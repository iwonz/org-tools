import { randomUUID } from "node:crypto";
import type { AdminCommand, PermissionGrant } from "@org-tools/types";
import type { PoolClient } from "pg";
import { parseOrganizationDocument } from "@/lib/org-file";
import {
  createTemporaryPassword,
  hashPassword,
  isPlausibleAccountEmail,
  normalizeAccountEmail,
} from "@/server/auth-crypto";
import { lockIdentityDirectory } from "@/server/modules/state";
import { AuthorizationDeniedError } from "@/server/organization-authorization";
import { isValidPermissionGrant, SUPER_ADMIN_ROLE_ID } from "@/server/permissions";

const validateGrants = (grants: readonly PermissionGrant[]): void => {
  const keys = grants.map((grant) => `${grant.permission}\0${grant.scope}`);
  if (
    grants.length > 256 ||
    new Set(keys).size !== keys.length ||
    grants.some((grant) => !isValidPermissionGrant(grant))
  ) {
    throw new SyntaxError();
  }
};

const assertLastSuperAdmin = async (
  client: PoolClient,
  accountId: string,
  next: { active?: boolean; roleId?: string },
): Promise<void> => {
  await client.query("SELECT pg_advisory_xact_lock(hashtext('org-tools:last-super-admin'))");
  const current = await client.query<{ role_id: string; status: string }>(
    "SELECT role_id::text, status FROM accounts WHERE id = $1 FOR UPDATE",
    [accountId],
  );
  const account = current.rows[0];
  if (!account) throw new AuthorizationDeniedError();
  const losesSuperAdmin =
    account.role_id === SUPER_ADMIN_ROLE_ID &&
    account.status === "active" &&
    (next.active === false || (next.roleId !== undefined && next.roleId !== SUPER_ADMIN_ROLE_ID));
  if (!losesSuperAdmin) return;
  const remaining = await client.query(
    "SELECT 1 FROM accounts WHERE role_id = $1 AND status = 'active' AND id <> $2 LIMIT 1",
    [SUPER_ADMIN_ROLE_ID, accountId],
  );
  if (remaining.rowCount === 0) throw new AuthorizationDeniedError();
};

export async function createAccount(
  client: PoolClient,
  command: Extract<AdminCommand, { type: "user.create" }>,
) {
  if (!isPlausibleAccountEmail(command.email)) throw new SyntaxError();
  const normalizedEmail = normalizeAccountEmail(command.email);
  const role = await client.query<{ system_key: string | null }>(
    "SELECT system_key FROM roles WHERE id = $1",
    [command.roleId],
  );
  if (!role.rows[0]) throw new AuthorizationDeniedError();
  if (role.rows[0].system_key !== "superAdmin" && !command.employeeId) throw new SyntaxError();
  if (command.employeeId) {
    await lockIdentityDirectory(client);
    const identity = await client.query<{ normalized_email: string | null }>(
      "SELECT normalized_email FROM employee_identities WHERE employee_id = $1",
      [command.employeeId],
    );
    if (!identity.rows[0] || identity.rows[0].normalized_email !== normalizedEmail)
      throw new SyntaxError();
  }
  const temporaryPassword = createTemporaryPassword();
  const accountId = randomUUID();
  await client.query(
    `INSERT INTO accounts
             (id, email, normalized_email, employee_id, role_id, password_hash, must_change_password, status)
           VALUES ($1, $2, $3, $4, $5, $6, TRUE, 'active')`,
    [
      accountId,
      command.email.trim().normalize("NFKC"),
      normalizedEmail,
      command.employeeId,
      command.roleId,
      await hashPassword(temporaryPassword),
    ],
  );
  await client.query(
    `INSERT INTO account_ui_states (account_id, ui_json)
           SELECT $1, bootstrap_ui_json FROM organization_documents WHERE singleton = TRUE`,
    [accountId],
  );
  return { accountId, temporaryPassword };
}

export async function updateAccess(
  client: PoolClient,
  command: Extract<AdminCommand, { type: "user.access.update" }>,
) {
  validateGrants(command.directGrants);
  await assertLastSuperAdmin(client, command.accountId, { roleId: command.roleId });
  const role = await client.query("SELECT 1 FROM roles WHERE id = $1", [command.roleId]);
  if (role.rowCount === 0) throw new AuthorizationDeniedError();
  const target = await client.query<{
    employee_id: string | null;
    system_key: string | null;
  }>(
    `SELECT a.employee_id::text, r.system_key FROM accounts a
           JOIN roles r ON r.id = $1 WHERE a.id = $2 AND (r.system_key IS DISTINCT FROM 'superAdmin' OR a.password_hash IS NOT NULL)`,
    [command.roleId, command.accountId],
  );
  if (
    !target.rows[0] ||
    (target.rows[0].system_key !== "superAdmin" && !target.rows[0].employee_id)
  ) {
    throw new SyntaxError();
  }
  await client.query(
    "UPDATE accounts SET role_id = $1, updated_at = clock_timestamp() WHERE id = $2",
    [command.roleId, command.accountId],
  );
  await client.query("DELETE FROM account_grants WHERE account_id = $1", [command.accountId]);
  if (command.directGrants.length) {
    await client.query(
      `INSERT INTO account_grants (account_id, permission, scope)
             SELECT $1, permission, scope FROM unnest($2::permission_name[], $3::permission_scope[]) AS grants(permission, scope)`,
      [
        command.accountId,
        command.directGrants.map((grant) => grant.permission),
        command.directGrants.map((grant) => grant.scope),
      ],
    );
  }
  await client.query("UPDATE sessions SET revoked_at = clock_timestamp() WHERE account_id = $1", [
    command.accountId,
  ]);
}

export async function updateStatus(
  client: PoolClient,
  command: Extract<AdminCommand, { type: "user.active.update" }>,
) {
  await assertLastSuperAdmin(client, command.accountId, { active: command.active });
  await client.query(
    "UPDATE accounts SET status = $1, updated_at = clock_timestamp() WHERE id = $2",
    [command.active ? "active" : "disabled", command.accountId],
  );
  if (!command.active)
    await client.query("UPDATE sessions SET revoked_at = clock_timestamp() WHERE account_id = $1", [
      command.accountId,
    ]);
}

export async function resetPassword(
  client: PoolClient,
  command: Extract<AdminCommand, { type: "user.password.reset" }>,
) {
  const target = await client.query(
    "SELECT 1 FROM accounts WHERE id = $1 AND password_hash IS NOT NULL FOR UPDATE",
    [command.accountId],
  );
  if (target.rowCount === 0) throw new AuthorizationDeniedError();
  const temporaryPassword = createTemporaryPassword();
  await client.query(
    "UPDATE accounts SET password_hash = $1, must_change_password = TRUE, updated_at = clock_timestamp() WHERE id = $2",
    [await hashPassword(temporaryPassword), command.accountId],
  );
  await client.query("UPDATE sessions SET revoked_at = clock_timestamp() WHERE account_id = $1", [
    command.accountId,
  ]);
  return temporaryPassword;
}

export async function revokeSessions(
  client: PoolClient,
  command: Extract<AdminCommand, { type: "user.sessions.revoke" }>,
) {
  const target = await client.query("SELECT 1 FROM accounts WHERE id = $1 FOR UPDATE", [
    command.accountId,
  ]);
  if (target.rowCount === 0) throw new AuthorizationDeniedError();
  await client.query("UPDATE sessions SET revoked_at = clock_timestamp() WHERE account_id = $1", [
    command.accountId,
  ]);
}

export async function changeEmail(
  client: PoolClient,
  command: Extract<AdminCommand, { type: "user.email.update" }>,
  sessionId: string,
) {
  if (!isPlausibleAccountEmail(command.email)) throw new SyntaxError();
  const normalizedEmail = normalizeAccountEmail(command.email);
  const target = await client.query<{ employee_id: string | null }>(
    "SELECT employee_id::text FROM accounts WHERE id = $1 FOR UPDATE",
    [command.accountId],
  );
  const employeeId = target.rows[0]?.employee_id;
  if (!employeeId) throw new SyntaxError();
  const document = await client.query<{ organization_json: unknown }>(
    "SELECT organization_json FROM organization_documents WHERE singleton = TRUE FOR UPDATE",
  );
  const row = document.rows[0];
  if (!row) throw new Error("organization_missing");
  const organization = parseOrganizationDocument(row.organization_json);
  const employee = organization.employees.find((item) => item.id === employeeId);
  if (!employee) throw new Error("identity_missing");
  employee.email = command.email.trim().normalize("NFKC");
  employee.updatedAt = new Date().toISOString();
  await client.query(
    `UPDATE organization_documents
           SET organization_json = $1::jsonb, revision = revision + 1, updated_at = clock_timestamp()
           WHERE singleton = TRUE`,
    [JSON.stringify(organization)],
  );
  await client.query(
    "UPDATE employee_identities SET normalized_email = $1, updated_at = clock_timestamp() WHERE employee_id = $2",
    [normalizedEmail, employeeId],
  );
  await client.query(
    "UPDATE accounts SET email = $1, normalized_email = $2, updated_at = clock_timestamp() WHERE id = $3",
    [employee.email, normalizedEmail, command.accountId],
  );
  await client.query(
    "UPDATE sessions SET revoked_at = clock_timestamp() WHERE account_id = $1 AND id <> $2",
    [command.accountId, sessionId],
  );
}
