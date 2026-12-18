import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import type {
  AccountId,
  AccountUiState,
  AuditEvent,
  OrganizationDocument,
  UiWriteResult,
} from "@org-tools/types";
import type { Pool, PoolClient } from "pg";
import {
  createBlankOrgToolsState,
  parseOrganizationDocument,
  parseOrgToolsUiState,
} from "@/lib/org-file";
import {
  organizationBusinessHash,
  organizationWithoutUpdateTimestamps,
} from "@/lib/organization-equality";
import { assertActiveSession, getDatabasePool, withDatabaseTransaction } from "@/server/database";
import {
  avatarColumn,
  lockIdentityDirectory,
  readStoredDocument,
  storedDocument,
  syncAvatars,
  syncEmployeeIdentities,
} from "@/server/modules/state";
import { organizationEvents } from "@/server/organization-audit";

type DocumentRow = {
  organization_json: unknown;
  avatars: Record<string, string> | null;
  revision: string | number;
  security_revision: string | number;
};

export type OrganizationSnapshot = {
  organization: OrganizationDocument;
  revision: number;
  securityRevision: number;
};

export const isIdempotentOrganizationRetry = (input: {
  candidate: OrganizationDocument;
  current: OrganizationSnapshot;
  expectedRevision: number;
  expectedSecurityRevision: number;
}): boolean =>
  input.expectedRevision < input.current.revision &&
  input.expectedSecurityRevision === input.current.securityRevision &&
  isDeepStrictEqual(
    organizationWithoutUpdateTimestamps(input.candidate),
    organizationWithoutUpdateTimestamps(input.current.organization),
  );

export const canRebaseOrganizationRetry = async (input: {
  current: OrganizationSnapshot;
  expectedOrganizationHash: string | undefined;
  expectedRevision: number;
  expectedSecurityRevision: number;
}): Promise<boolean> =>
  input.expectedOrganizationHash !== undefined &&
  input.expectedRevision < input.current.revision &&
  input.expectedSecurityRevision === input.current.securityRevision &&
  input.expectedOrganizationHash === (await organizationBusinessHash(input.current.organization));

export class OrganizationConflictError extends Error {
  constructor(
    readonly revision: number,
    readonly securityRevision: number,
  ) {
    super("Organization revision changed.");
    this.name = "OrganizationConflictError";
  }
}

const asNumber = (value: string | number): number => Number(value);

const parseDocumentRow = (row: DocumentRow): OrganizationSnapshot => {
  const organization = readStoredDocument(row.organization_json, row.avatars);
  return {
    organization,
    revision: asNumber(row.revision),
    securityRevision: asNumber(row.security_revision),
  };
};

const readRow = async (client: PoolClient, lock = false): Promise<DocumentRow> => {
  if (lock) await lockIdentityDirectory(client);
  const result = await client.query<DocumentRow>(
    `SELECT organization_json, revision, security_revision, ${avatarColumn}
     FROM organization_documents WHERE singleton = TRUE`,
  );
  const row = result.rows[0];
  if (!row) throw new Error("Organization document is missing.");
  return row;
};

export const readOrganizationSnapshot = async (
  database: Pool | PoolClient,
): Promise<OrganizationSnapshot> => {
  const result = await database.query<DocumentRow>(
    `SELECT organization_json, revision, security_revision, ${avatarColumn}
     FROM organization_documents WHERE singleton = TRUE`,
  );
  const row = result.rows[0];
  if (!row) throw new Error("Organization document is missing.");
  return parseDocumentRow(row);
};

export const appendAuditEvent = async (
  client: PoolClient,
  input: Omit<AuditEvent, "createdAt" | "id">,
): Promise<void> => {
  // Restore may have replaced the actor's account. Imported rows bypass this writer.
  const localOnly = input.action === "backup.restore";
  const sql = localOnly
    ? `INSERT INTO installation_audit
         (id, actor_account_id, action, target_ids, result, correlation_id)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6)`
    : `WITH event AS (
         INSERT INTO audit_events (id, actor_account_id, action, target_ids, result, correlation_id)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6)
         RETURNING *
       )
       INSERT INTO installation_audit SELECT * FROM event WHERE is_administrative_event(action)`;
  await client.query(sql, [
    randomUUID(),
    input.actorAccountId,
    input.action,
    JSON.stringify(input.targetIds),
    input.result,
    input.correlationId,
  ]);
};

const pruneServerEvents = async (client: PoolClient): Promise<void> => {
  await client.query(
    `DELETE FROM server_events
     WHERE id < COALESCE(
       (SELECT id FROM server_events ORDER BY id DESC OFFSET 9999 LIMIT 1),
       0
     )`,
  );
};

export class OrganizationRepository {
  constructor(private readonly pool: Pool = getDatabasePool()) {}

  async ensureInitialized(): Promise<OrganizationSnapshot> {
    return withDatabaseTransaction(async (client) => {
      const existing = await client.query(
        "SELECT 1 FROM organization_documents WHERE singleton = TRUE",
      );
      if (existing.rowCount === 0) {
        const blank = createBlankOrgToolsState();
        await client.query(
          `INSERT INTO organization_documents
             (singleton, organization_json, bootstrap_ui_json, revision, security_revision)
           VALUES (TRUE, $1::jsonb, $2::jsonb, 1, 1)`,
          [JSON.stringify(blank.organization), JSON.stringify(blank.ui)],
        );
        await syncEmployeeIdentities(client, [], blank.organization.employees);
      }
      return parseDocumentRow(await readRow(client));
    }, this.pool);
  }

  async read(): Promise<OrganizationSnapshot> {
    const result = await this.pool.query<DocumentRow>(
      `SELECT organization_json, revision, security_revision, ${avatarColumn}
       FROM organization_documents WHERE singleton = TRUE`,
    );
    const row = result.rows[0];
    if (!row) return this.ensureInitialized();
    return parseDocumentRow(row);
  }

  parseOrganization(
    value: unknown,
    scope: "complete" | "projection" = "complete",
  ): OrganizationDocument {
    return parseOrganizationDocument(value, scope);
  }

  async readUi(accountId: AccountId): Promise<AccountUiState> {
    const result = await this.pool.query<{ ui_json: unknown }>(
      `SELECT ui_json FROM account_ui_states WHERE account_id = $1
       UNION ALL
       SELECT bootstrap_ui_json FROM organization_documents WHERE singleton = TRUE
       LIMIT 1`,
      [accountId],
    );
    const value = result.rows[0]?.ui_json;
    if (!value) throw new Error("Account UI state is missing.");
    return parseOrgToolsUiState(value);
  }

  async writeUi(accountId: AccountId, sessionId: string, ui: unknown): Promise<UiWriteResult> {
    const parsed = parseOrgToolsUiState(ui);
    const eventId = await withDatabaseTransaction(async (client) => {
      await assertActiveSession(client, accountId, sessionId);
      await client.query(
        `INSERT INTO account_ui_states (account_id, ui_json, updated_at)
         VALUES ($1, $2::jsonb, clock_timestamp())
         ON CONFLICT (account_id) DO UPDATE SET
           ui_json = EXCLUDED.ui_json,
           updated_at = EXCLUDED.updated_at`,
        [accountId, JSON.stringify(parsed)],
      );
      const event = await client.query<{ id: string }>(
        `INSERT INTO server_events
           (organization_revision, security_revision, event_kind, account_id)
         SELECT revision, security_revision, 'ui', $1
         FROM organization_documents WHERE singleton = TRUE
         RETURNING id::text`,
        [accountId],
      );
      await pruneServerEvents(client);
      const id = event.rows[0]?.id;
      if (!id) throw new Error("UI event was not created.");
      return id;
    }, this.pool);
    return { eventId, ui: parsed };
  }

  async replaceOrganization(input: {
    actorAccountId: AccountId;
    correlationId: string;
    expectedOrganizationHash?: string;
    expectedRevision: number;
    expectedSecurityRevision: number;
    organization: unknown;
    sessionId: string;
  }): Promise<OrganizationSnapshot> {
    return withDatabaseTransaction(async (client) => {
      await assertActiveSession(client, input.actorAccountId, input.sessionId);
      const row = await readRow(client, true);
      const current = parseDocumentRow(row);
      const candidate = this.parseOrganization(input.organization);
      if (
        current.revision !== input.expectedRevision ||
        current.securityRevision !== input.expectedSecurityRevision
      ) {
        if (
          isIdempotentOrganizationRetry({
            candidate,
            current,
            expectedRevision: input.expectedRevision,
            expectedSecurityRevision: input.expectedSecurityRevision,
          })
        ) {
          return current;
        }
        const canRebase = await canRebaseOrganizationRetry({
          current,
          expectedOrganizationHash: input.expectedOrganizationHash,
          expectedRevision: input.expectedRevision,
          expectedSecurityRevision: input.expectedSecurityRevision,
        });
        if (!canRebase) {
          throw new OrganizationConflictError(current.revision, current.securityRevision);
        }
      }
      await syncEmployeeIdentities(client, current.organization.employees, candidate.employees);
      await syncAvatars(client, current.organization.employees, candidate.employees);
      const currentViewIds = new Set(current.organization.views.map((view) => view.id));
      const creatorAudience = {
        subjects: [],
        userIds: [input.actorAccountId],
      };
      for (const view of candidate.views) {
        if (view.kind !== "custom" || currentViewIds.has(view.id)) continue;
        await client.query(
          `INSERT INTO resource_policies
             (resource_kind, resource_id, read_audience, write_audience, hide_employees_when_unread)
           VALUES ('view', $1, $2::jsonb, '{"subjects":[],"userIds":[]}'::jsonb, FALSE)
           ON CONFLICT (resource_kind, resource_id) DO NOTHING`,
          [view.id, JSON.stringify(creatorAudience)],
        );
      }
      const policyResources = {
        employeeField: new Set(candidate.employeeFieldDefinitions.map((field) => field.id)),
        staffingSlot: new Set(
          candidate.views.flatMap((view) =>
            view.structure.units.flatMap((unit) => unit.staffingSlots.map((slot) => slot.id)),
          ),
        ),
        tag: new Set(candidate.tags.map((tag) => tag.id)),
        unit: new Set(
          candidate.views.flatMap((view) => view.structure.units.map((unit) => unit.id)),
        ),
        view: new Set(candidate.views.map((view) => view.id)),
      } as const;
      for (const [kind, identifiers] of Object.entries(policyResources)) {
        const ids = [...identifiers];
        const preserveBuiltIns =
          kind === "employeeField" ? " AND resource_id NOT LIKE 'builtin:%'" : "";
        if (ids.length === 0) {
          await client.query(
            `DELETE FROM resource_policies WHERE resource_kind = $1${preserveBuiltIns}`,
            [kind],
          );
        } else {
          await client.query(
            `DELETE FROM resource_policies WHERE resource_kind = $1 AND NOT (resource_id = ANY($2::text[]))${preserveBuiltIns}`,
            [kind, ids],
          );
        }
      }
      const revision = current.revision + 1;
      await client.query(
        `UPDATE organization_documents
         SET organization_json = $1::jsonb, revision = $2, updated_at = clock_timestamp()
         WHERE singleton = TRUE`,
        [JSON.stringify(storedDocument(candidate)), revision],
      );
      await client.query(
        `INSERT INTO server_events
           (organization_revision, security_revision, event_kind, account_id)
         VALUES ($1, $2, 'organization', NULL)`,
        [revision, current.securityRevision],
      );
      await pruneServerEvents(client);
      const events = organizationEvents(current.organization, candidate);
      if (!events.length) events.push({ action: "organization.replace", targetIds: [] });
      for (const event of events)
        await appendAuditEvent(client, {
          ...event,
          actorAccountId: input.actorAccountId,
          correlationId: input.correlationId,
          result: "succeeded",
        });
      return {
        organization: candidate,
        revision,
        securityRevision: current.securityRevision,
      };
    }, this.pool);
  }

  async incrementSecurityRevision(client: PoolClient, eventKind: "restore" | "security") {
    const result = await client.query<{ revision: string; security_revision: string }>(
      `UPDATE organization_documents
       SET security_revision = security_revision + 1, updated_at = clock_timestamp()
       WHERE singleton = TRUE
       RETURNING revision, security_revision`,
    );
    const row = result.rows[0];
    if (!row) throw new Error("Organization document is missing.");
    await client.query(
      `INSERT INTO server_events
         (organization_revision, security_revision, event_kind, account_id)
       VALUES ($1, $2, $3, NULL)`,
      [row.revision, row.security_revision, eventKind],
    );
    await pruneServerEvents(client);
    return { revision: Number(row.revision), securityRevision: Number(row.security_revision) };
  }
}
