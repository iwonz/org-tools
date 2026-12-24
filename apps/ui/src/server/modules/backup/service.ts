import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Pool, PoolClient } from "pg";
import type { AuthenticatedSession } from "@/server/auth-service";
import { AuthService } from "@/server/auth-service";
import { assertActiveSession, getDatabasePool, withDatabaseTransaction } from "@/server/database";
import {
  avatarColumn,
  readStoredDocument,
  storedDocument,
  syncAvatars,
} from "@/server/modules/state";
import { AuthorizationDeniedError } from "@/server/organization-authorization";
import { appendAuditEvent } from "@/server/organization-repository";
import { loadRuntimeConfig } from "@/server/runtime-config";
import { decryptBackup, encryptBackupSegments } from "./archive";
import { asRecord, type BackupPayload, validateBackupPayload } from "./validation";

const schemaVersion = async (client: PoolClient | Pool): Promise<number> => {
  const result = await client.query<{ version: string }>(
    "SELECT count(*)::text AS version FROM schema_migrations",
  );
  return Number(result.rows[0]?.version ?? 0);
};

// History is read lazily from the same transaction during serialization.
const readSnapshot = async (client: PoolClient): Promise<Omit<BackupPayload, "auditEvents">> => {
  const document = await client.query(
    `SELECT organization_json AS document, ${avatarColumn}, bootstrap_ui_json AS "bootstrapUi",
              revision, security_revision AS "securityRevision", created_at AS "createdAt",
              updated_at AS "updatedAt" FROM organization_documents WHERE singleton = TRUE`,
  );
  const roles = await client.query(
    "SELECT id::text, name, system_key, created_at, updated_at FROM roles ORDER BY id",
  );
  const roleGrants = await client.query(
    "SELECT role_id::text, permission, scope FROM role_grants ORDER BY role_id, permission, scope",
  );
  const identities = await client.query(
    "SELECT employee_id::text, normalized_email, updated_at FROM employee_identities ORDER BY employee_id",
  );
  const accounts = await client.query(
    "SELECT id::text, email, normalized_email, employee_id::text, role_id::text, password_hash, sole_provider_id, must_change_password, status, created_at, updated_at FROM accounts ORDER BY id",
  );
  const accountGrants = await client.query(
    "SELECT account_id::text, permission, scope FROM account_grants ORDER BY account_id, permission, scope",
  );
  const policies = await client.query(
    "SELECT resource_kind, resource_id, read_audience, write_audience, hide_employees_when_unread, updated_at FROM resource_policies ORDER BY resource_kind, resource_id",
  );
  const uiStates = await client.query(
    "SELECT account_id::text, ui_json, updated_at FROM account_ui_states ORDER BY account_id",
  );
  const row = document.rows[0];
  if (!row) throw new Error("organization_missing");
  const { avatars, ...organization } = row;
  organization.document = readStoredDocument(row.document, avatars);
  return {
    accountGrants: accountGrants.rows,
    accounts: accounts.rows,
    employeeIdentities: identities.rows,
    accountIdentities: (
      await client.query(
        "SELECT account_id,provider_id,subject FROM account_identities ORDER BY account_id,provider_id",
      )
    ).rows,
    providers: (
      await client.query(
        "SELECT id, preset, issuer, name, client_id, scopes FROM oidc_providers ORDER BY id",
      )
    ).rows,
    registrationPolicy: (await client.query("SELECT manual, approval FROM registration_policy"))
      .rows,
    registrations: (
      await client.query(
        "SELECT id,email,first_name,last_name,provider_id,subject,password_hash,to_json(created_at) AS created_at FROM registrations ORDER BY id",
      )
    ).rows,
    organization,
    resourcePolicies: policies.rows,
    roleGrants: roleGrants.rows,
    roles: roles.rows,
    schemaVersion: await schemaVersion(client),
    uiStates: uiStates.rows,
  };
};

async function encryptSnapshot(client: PoolClient, passphrase: string) {
  const snapshot = await readSnapshot(client);
  return encryptBackupSegments({ ...snapshot, auditEvents: [] }, passphrase, undefined, client);
}

// Only validated, exact-key table records reach this adapter. Omitted database columns keep
// their defaults, including disabled provider state and the singleton policy key.
export const insertRows = async (
  client: PoolClient,
  table: string,
  rows: unknown[],
): Promise<void> => {
  if (!rows.length) return;
  const keys = Object.keys(asRecord(rows[0]));
  if (!keys.length || ![table, ...keys].every((name) => /^[a-z_]+$/u.test(name)))
    throw new Error("invalid_backup");
  const columns = keys.map((key) => `"${key}"`).join(", ");
  const sql = `INSERT INTO ${table} (${columns}) SELECT ${columns} FROM jsonb_populate_recordset(NULL::${table}, $1::jsonb)`;
  for (let offset = 0; offset < rows.length; offset += 256) {
    await client.query(sql, [JSON.stringify(rows.slice(offset, offset + 256))]);
  }
};

export class BackupService {
  constructor(private readonly pool: Pool = getDatabasePool()) {}

  async create(
    session: AuthenticatedSession,
    currentPassword: string,
    passphrase: string,
  ): Promise<Buffer[]> {
    if (session.role.systemKey !== "superAdmin") throw new AuthorizationDeniedError();
    await new AuthService(this.pool).verifyCurrentPassword(session, currentPassword);
    const file = await withDatabaseTransaction(
      async (client) => {
        await assertActiveSession(client, session.account.id, session.sessionId);
        return encryptSnapshot(client, passphrase);
      },
      this.pool,
      { isolation: "repeatable read", readOnly: true },
    );
    await withDatabaseTransaction(
      (client) =>
        appendAuditEvent(client, {
          action: "backup.create",
          actorAccountId: session.account.id,
          correlationId: randomUUID(),
          result: "succeeded",
          targetIds: [],
        }),
      this.pool,
    );
    return file;
  }

  async restore(
    session: AuthenticatedSession,
    currentPassword: string,
    passphrase: string,
    file: Buffer,
  ): Promise<void> {
    if (session.role.systemKey !== "superAdmin") throw new AuthorizationDeniedError();
    await new AuthService(this.pool).verifyCurrentPassword(session, currentPassword);
    const payload = await decryptBackup(file, passphrase);
    const currentVersion = await schemaVersion(this.pool);
    const validated = await validateBackupPayload(payload, currentVersion);
    const config = loadRuntimeConfig();
    await mkdir(config.backupPath, { mode: 0o700, recursive: true });
    const recoveryPath = join(
      config.backupPath,
      `pre-restore-${new Date().toISOString().replaceAll(":", "-")}.org-tools-backup`,
    );
    await withDatabaseTransaction(
      async (client) => {
        await assertActiveSession(client, session.account.id, session.sessionId);
        const recovery = await encryptSnapshot(client, passphrase);
        await writeFile(recoveryPath, recovery, { flag: "wx", mode: 0o600 });
        for (const table of [
          "hr_sources",
          "oidc_flows",
          "registration_policy",
          "registrations",
          "sessions",
          "login_rate_limits",
          "account_grants",
          "account_ui_states",
          "audit_events",
          "resource_policies",
          "server_events",
          "account_identities",
          "accounts",
          "oidc_providers",
          "employee_avatars",
          "employee_identities",
          "role_grants",
          "roles",
          "organization_documents",
        ]) {
          await client.query(`DELETE FROM ${table}`);
        }
        const organization = payload.organization as Record<string, unknown>;
        await client.query(
          `INSERT INTO organization_documents
           (singleton, organization_json, bootstrap_ui_json, revision, security_revision, created_at, updated_at)
         VALUES (TRUE, $1::jsonb, $2::jsonb, $3, $4, $5, clock_timestamp())`,
          [
            JSON.stringify(storedDocument(validated.organization)),
            JSON.stringify(payload.organization.bootstrapUi),
            organization.revision,
            Number(organization.securityRevision) + 1,
            organization.createdAt,
          ],
        );
        await insertRows(client, "roles", payload.roles);
        await insertRows(client, "role_grants", payload.roleGrants);
        await insertRows(client, "employee_identities", payload.employeeIdentities);
        await syncAvatars(client, [], validated.organization.employees, true);
        await insertRows(client, "registration_policy", payload.registrationPolicy);
        await insertRows(client, "oidc_providers", payload.providers);
        await insertRows(client, "registrations", payload.registrations);
        await insertRows(client, "accounts", payload.accounts);
        await insertRows(client, "account_identities", payload.accountIdentities);
        await insertRows(client, "account_grants", payload.accountGrants);
        await insertRows(client, "resource_policies", payload.resourcePolicies);
        await insertRows(client, "account_ui_states", validated.uiStates);
        await insertRows(client, "audit_events", payload.auditEvents);
        await appendAuditEvent(client, {
          action: "backup.restore",
          actorAccountId: session.account.id,
          correlationId: randomUUID(),
          result: "succeeded",
          targetIds: [],
        });
        await client.query(
          `INSERT INTO server_events (organization_revision, security_revision, event_kind, account_id)
         SELECT revision, security_revision, 'restore', NULL FROM organization_documents WHERE singleton = TRUE`,
        );
      },
      this.pool,
      { maintenance: "exclusive" },
    );
  }
}
