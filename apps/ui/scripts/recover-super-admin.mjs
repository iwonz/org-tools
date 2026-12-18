import { randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import process from "node:process";
import { createInterface } from "node:readline/promises";
import argon2 from "argon2";

const pg = createRequire(import.meta.url)("pg");

const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required.`);
  return value;
};

export const recoverAccount = async (client, email) => {
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock_shared(hashtext('org-tools:maintenance'))");
    const account = await client.query(
      `SELECT a.id::text FROM accounts a JOIN roles r ON r.id = a.role_id
       WHERE a.normalized_email = $1 AND r.system_key = 'superAdmin' AND a.status = 'active'
       FOR UPDATE`,
      [email],
    );
    const accountId = account.rows[0]?.id;
    if (!accountId) throw new Error("Active Super Administrator was not found.");
    const password = randomBytes(24).toString("base64url");
    const encoded = await argon2.hash(password, {
      hashLength: 32,
      memoryCost: 65_536,
      parallelism: 1,
      timeCost: 3,
      type: argon2.argon2id,
    });
    await client.query(
      "UPDATE accounts SET password_hash = $1, must_change_password = TRUE, sole_provider_id = NULL, updated_at = clock_timestamp() WHERE id = $2",
      [encoded, accountId],
    );
    await client.query("DELETE FROM administrator_factors WHERE account_id=$1", [accountId]);
    await client.query("UPDATE sessions SET revoked_at = clock_timestamp() WHERE account_id = $1", [
      accountId,
    ]);
    await client.query(
      `INSERT INTO installation_audit (id, actor_account_id, action, target_ids, result, correlation_id)
       VALUES ($1, NULL, 'auth.super-admin.recovery', $2::jsonb, 'succeeded', $3)`,
      [randomUUID(), JSON.stringify([accountId]), randomUUID()],
    );
    const revision = await client.query(
      `UPDATE organization_documents
       SET security_revision = security_revision + 1, updated_at = clock_timestamp()
       WHERE singleton = TRUE
       RETURNING revision, security_revision`,
    );
    const document = revision.rows[0];
    if (!document) throw new Error("Organization document was not found.");
    await client.query(
      `INSERT INTO server_events
         (organization_revision, security_revision, event_kind, account_id)
       VALUES ($1, $2, 'security', NULL)`,
      [document.revision, document.security_revision],
    );
    await client.query("COMMIT");
    return password;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
};

const main = async () => {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error("Recovery requires an interactive TTY.");
  }
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  let email;
  try {
    email = (await terminal.question("Super Administrator email: "))
      .trim()
      .normalize("NFKC")
      .toLocaleLowerCase("en-US");
  } finally {
    terminal.close();
  }
  const sslMode = required("ORG_TOOLS_DB_SSLMODE");
  if (!["disable", "require", "verify-ca", "verify-full"].includes(sslMode)) {
    throw new Error("ORG_TOOLS_DB_SSLMODE is invalid.");
  }
  const client = new pg.Client({
    database: required("POSTGRES_DB"),
    host: required("ORG_TOOLS_DB_HOST"),
    password: required("ORG_TOOLS_DB_PASSWORD"),
    port: Number(required("ORG_TOOLS_DB_PORT")),
    ssl:
      sslMode === "disable"
        ? undefined
        : { rejectUnauthorized: sslMode === "verify-ca" || sslMode === "verify-full" },
    user: required("ORG_TOOLS_DB_USER"),
  });
  await client.connect();
  try {
    const password = await recoverAccount(client, email);
    process.stdout.write(
      `Sessions revoked. Change this temporary password at sign-in: ${password}\n`,
    );
  } finally {
    await client.end();
  }
};

if (import.meta.main) {
  main().catch(() => {
    process.stderr.write(
      "Recovery failed. Use a trusted interactive terminal and an active Super Administrator account.\n",
    );
    process.exitCode = 1;
  });
}
