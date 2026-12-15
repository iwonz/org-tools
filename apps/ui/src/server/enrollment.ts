import { randomUUID } from "node:crypto";
import type { SignInOptions } from "@org-tools/types";
import type { PoolClient } from "pg";
import {
  digestToken,
  hashPassword,
  isPlausibleAccountEmail,
  normalizeAccountEmail,
} from "@/server/auth-crypto";
import { AuthenticationError, issueFederatedSession, rateLimitBucket } from "@/server/auth-service";
import { getDatabasePool, withDatabaseTransaction } from "@/server/database";
import {
  appendAuditEvent,
  OrganizationRepository,
  parseOrganizationDocument,
} from "@/server/organization-repository";
import { EMPLOYEE_ROLE_ID } from "@/server/permissions";
import { boundedText, type Provider } from "@/server/provider-settings";
import { exactRecord } from "@/server/request-security";

type Policy = Pick<SignInOptions, "manual" | "approval">;
export type Application = {
  email: string;
  first_name: string;
  last_name: string;
  role_id: string;
  provider_id: string | null;
  subject: string | null;
  password_hash: string | null;
};

export const signInOptions = async (): Promise<SignInOptions> => {
  const pool = getDatabasePool();
  const policy = await pool.query<Policy>("SELECT manual, approval FROM registration_policy");
  const providers = await pool.query<{ id: string; name: string }>(
    "SELECT id, name FROM oidc_providers WHERE enabled ORDER BY name,id",
  );
  return { ...readPolicy(policy.rows[0]), providers: providers.rows };
};

const readPolicy = (row: Policy | undefined) => {
  if (!row) throw new Error("registration_policy_missing");
  return row;
};

export const lockPolicy = async (client: PoolClient) =>
  readPolicy(
    (await client.query<Policy>("SELECT manual, approval FROM registration_policy FOR UPDATE"))
      .rows[0],
  );

export const rateLimitEnrollment = async (kind: "oidc" | "register", key?: string) => {
  const allowed = await withDatabaseTransaction(async (client) => {
    if (!(await rateLimitBucket(client, `${kind}:instance`, 120, true))) return false;
    return (
      key === undefined ||
      rateLimitBucket(client, `${kind}:${digestToken(key).toString("hex")}`, 8, true)
    );
  });
  if (!allowed) throw new AuthenticationError("rate_limited");
};

export const registrationEmail = (raw: unknown) => {
  const email = normalizeAccountEmail(boundedText(raw, 320));
  if (!isPlausibleAccountEmail(email) || !/^[^\s@]+@[^\s@]+$/u.test(email)) throw new SyntaxError();
  return email;
};

export const enrollmentAudit = async (
  client: PoolClient,
  action: string,
  targetIds: string[],
  actorAccountId: string | null = null,
  result: "succeeded" | "denied" = "succeeded",
) =>
  appendAuditEvent(client, {
    action,
    targetIds,
    actorAccountId,
    result,
    correlationId: randomUUID(),
  });

const activate = async (client: PoolClient, request: Application, reviewed: boolean) => {
  const { email, first_name, last_name, role_id, provider_id, subject, password_hash } = request;
  await client.query("SELECT singleton FROM organization_documents WHERE singleton FOR UPDATE");
  const identity = await client.query<{ employee_id: string }>(
    "SELECT employee_id FROM employee_identities WHERE normalized_email=$1",
    [email],
  );
  let employeeId = identity.rows[0]?.employee_id;
  if (employeeId && !provider_id && !reviewed) return null;
  if (!employeeId) {
    employeeId = randomUUID();
    const document = await client.query(
      "SELECT organization_json FROM organization_documents WHERE singleton",
    );
    const organization = parseOrganizationDocument(document.rows[0].organization_json);
    const now = new Date().toISOString();
    organization.employees.push({
      id: employeeId,
      createdAt: now,
      updatedAt: now,
      email,
      firstName: first_name,
      lastName: last_name,
      avatarBase64Url: null,
      birthday: null,
      customFieldValues: {},
      gender: "unspecified",
      phone: null,
      profileUrl: null,
      tags: [],
      username: null,
    });
    const candidate = parseOrganizationDocument(organization);
    await client.query(
      "UPDATE organization_documents SET organization_json=$1::jsonb, revision=revision+1, updated_at=clock_timestamp() WHERE singleton",
      [JSON.stringify(candidate)],
    );
    await client.query(
      "INSERT INTO employee_identities(employee_id,normalized_email) VALUES($1,$2)",
      [employeeId, email],
    );
  }
  const id = randomUUID();
  await client.query(
    `INSERT INTO accounts
 (id,email,normalized_email,employee_id,role_id,password_hash,must_change_password,status,provider_id,subject)
 VALUES ($1,$2,$2,$3,$4,$5,FALSE,'active',$6,$7)`,
    [id, email, employeeId, role_id, password_hash, provider_id, subject],
  );
  await client.query(
    "INSERT INTO account_ui_states(account_id,ui_json) SELECT $1,bootstrap_ui_json FROM organization_documents WHERE singleton",
    [id],
  );
  await enrollmentAudit(client, "registration.activate", [id, employeeId]);
  return id;
};

const applyForAccount = async (client: PoolClient, request: Application, policy: Policy) => {
  const { email, first_name, last_name, role_id, provider_id, subject, password_hash } = request;
  const conflict = await client.query("SELECT 1 FROM accounts WHERE normalized_email=$1", [email]);
  if (conflict.rowCount) return null;
  const previous = await client.query<{
    provider_id: string | null;
    subject: string | null;
    email: string;
  }>(
    "SELECT email,provider_id,subject FROM registrations WHERE email=$1 OR (provider_id=$2 AND subject=$3)",
    [email, provider_id, subject],
  );
  if (previous.rows.length) {
    const row = previous.rows[0];
    return row?.email === email && row.provider_id === provider_id && row.subject === subject
      ? "pending"
      : null;
  }
  if (policy.approval) {
    const id = randomUUID();
    await client.query(
      `INSERT INTO registrations (id,email,first_name,last_name,role_id,provider_id,subject,password_hash)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id, email, first_name, last_name, role_id, provider_id, subject, password_hash],
    );
    await enrollmentAudit(client, "registration.request", [id]);
    return "pending";
  }
  const id = await activate(client, request, false);
  if (id) await new OrganizationRepository().incrementSecurityRevision(client, "security");
  return id;
};

export const registerPassword = async (value: unknown) => {
  const input = exactRecord(value, ["email", "password", "firstName", "lastName"]);
  const email = registrationEmail(input.email);
  const first_name = boundedText(input.firstName, 120, true).trim();
  const last_name = boundedText(input.lastName, 120, true).trim();
  if (typeof input.password !== "string" || input.password.length > 256) throw new SyntaxError();
  const enabled = await getDatabasePool().query(
    "SELECT 1 FROM registration_policy WHERE manual AND EXISTS (SELECT 1 FROM accounts)",
  );
  if (!enabled.rowCount) throw new AuthenticationError("invalid_credentials");
  await rateLimitEnrollment("register", email);
  const password_hash = await hashPassword(input.password);
  await withDatabaseTransaction(async (client) => {
    const policy = await lockPolicy(client);
    if (!policy.manual) throw new AuthenticationError("invalid_credentials");
    const outcome = await applyForAccount(
      client,
      {
        email,
        first_name,
        last_name,
        password_hash,
        provider_id: null,
        role_id: EMPLOYEE_ROLE_ID,
        subject: null,
      },
      policy,
    );
    if (!outcome) await enrollmentAudit(client, "registration.request", [], null, "denied");
  });
};

export const decideRegistration = async (client: PoolClient, id: string, approve: boolean) => {
  const { rows } = await client.query<Application>(
    "DELETE FROM registrations WHERE id=$1 RETURNING *",
    [id],
  );
  const row = rows[0];
  if (!row) throw new SyntaxError();
  if (!approve) return;
  if (row.provider_id) {
    const active = await client.query("SELECT 1 FROM oidc_providers WHERE id=$1 AND enabled", [
      row.provider_id,
    ]);
    if (!active.rowCount) throw new SyntaxError();
  }
  await activate(client, row, true);
};

export const signInFederated = async (provider: Provider, request: Application) =>
  withDatabaseTransaction(async (client) => {
    const policy = await lockPolicy(client);
    const active = await client.query(
      "SELECT 1 FROM oidc_providers WHERE id=$1 AND revision=$2 AND enabled",
      [provider.id, provider.revision],
    );
    if (!active.rowCount || request.provider_id !== provider.id || !request.subject)
      throw new AuthenticationError("invalid_credentials");
    const { rows } = await client.query<{
      id: string;
      normalized_email: string;
      role_id: string;
      status: string;
    }>(
      "SELECT id,normalized_email,role_id,status FROM accounts WHERE provider_id=$1 AND subject=$2 FOR UPDATE",
      [provider.id, request.subject],
    );
    const account = rows[0];
    let id: string;
    if (account) {
      if (account.normalized_email !== request.email || account.status !== "active")
        throw new AuthenticationError("invalid_credentials");
      id = account.id;
      if (account.role_id !== request.role_id) {
        await client.query(
          "UPDATE accounts SET role_id=$1,updated_at=clock_timestamp() WHERE id=$2",
          [request.role_id, id],
        );
        await client.query(
          "UPDATE sessions SET revoked_at=clock_timestamp() WHERE account_id=$1 AND revoked_at IS NULL",
          [id],
        );
        await enrollmentAudit(client, "oidc.role", [id, request.role_id]);
        await new OrganizationRepository().incrementSecurityRevision(client, "security");
      }
    } else {
      const outcome = await applyForAccount(client, request, policy);
      if (!outcome) throw new AuthenticationError("invalid_credentials");
      if (outcome === "pending") return null;
      id = outcome;
    }
    const session = await issueFederatedSession(client, id);
    await enrollmentAudit(client, "oidc.login", [provider.id], id);
    return session;
  });
