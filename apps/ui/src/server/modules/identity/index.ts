import type { Pool, PoolClient } from "pg";
import { verifyPassword } from "@/server/auth-crypto";
import { exactRecord } from "@/server/request-security";
import { consumeRecoveryCode, replaceRecoveryCodes } from "./recovery";
import { createFactor, verifyFactor } from "./totp";

export type FactorCommand = {
  action:
    | "factor.start"
    | "factor.confirm"
    | "factor.recover"
    | "factor.generate"
    | "factor.verify"
    | "factor.enable"
    | "factor.disable"
    | "factor.remove"
    | "factor.cancel";
  password: string;
  code: string;
};

export function parseFactorCommand(value: unknown): FactorCommand {
  const { action, password, code } = exactRecord(value, ["action", "password", "code"]);
  if (
    typeof password !== "string" ||
    password.length > 256 ||
    typeof code !== "string" ||
    code.length > (action === "factor.recover" ? 64 : 6)
  )
    throw new SyntaxError();
  switch (action) {
    case "factor.start":
    case "factor.confirm":
    case "factor.recover":
    case "factor.generate":
    case "factor.verify":
    case "factor.enable":
    case "factor.disable":
    case "factor.remove":
    case "factor.cancel":
      return { action, password, code };
    default:
      throw new SyntaxError();
  }
}

export async function readFactor(database: Pool | PoolClient, accountId: string) {
  const { rows } = await database.query<{
    required: boolean;
    enrolled: boolean;
    hasCodes: boolean;
  }>(
    `
    SELECT require_factor AS required, EXISTS(
      SELECT 1 FROM administrator_factors WHERE account_id=$1 AND last_counter IS NOT NULL
    ) AS enrolled, EXISTS (
      SELECT 1 FROM administrator_recovery_codes WHERE account_id=$1
    ) AS "hasCodes" FROM administrator_policy WHERE singleton`,
    [accountId],
  );
  if (!rows[0]) throw new Error("Missing administrator policy");
  return rows[0];
}

export async function lockFactorPolicy(client: PoolClient, write = false) {
  const result = await client.query<{ require_factor: boolean }>(
    `SELECT require_factor FROM administrator_policy WHERE singleton FOR ${write ? "UPDATE" : "SHARE"}`,
  );
  if (!result.rows[0]) throw new Error("Missing administrator policy");
  return result.rows[0].require_factor;
}

type Actor = {
  id: string;
  sessionId: string;
  pending: boolean;
  passwordHash: string;
  roleId: string;
};

export async function applyFactor(
  client: PoolClient,
  actor: Actor,
  command: FactorCommand,
  required: boolean,
): Promise<{ key?: string; label?: string; recoveryCodes?: string[] } | null> {
  const { action, code, password } = command;
  const { id, sessionId, pending } = actor;
  if (action === "factor.recover") {
    if (!pending || !required) return null;
    return (await consumeRecoveryCode(client, id, code)) ? {} : null;
  }
  if (action === "factor.cancel") {
    await client.query(
      "DELETE FROM administrator_factors WHERE account_id=$1 AND enrollment_session=$2",
      [id, sessionId],
    );
    return {};
  }
  if (
    pending &&
    (!required || !["factor.start", "factor.confirm", "factor.verify"].includes(action))
  )
    return null;
  if (action === "factor.verify" && !pending) return null;
  if (
    action !== "factor.verify" &&
    action !== "factor.confirm" &&
    !(await verifyPassword(actor.passwordHash, password)).valid
  )
    return null;
  if (action === "factor.start") {
    const next = createFactor(id);
    const result = await client.query(
      `INSERT INTO administrator_factors(account_id, sealed_key, enrollment_session, expires_at)
      VALUES ($1,$2,$3,clock_timestamp()+interval '5 minutes')
      ON CONFLICT (account_id) DO UPDATE SET sealed_key=EXCLUDED.sealed_key,
        enrollment_session=EXCLUDED.enrollment_session,expires_at=EXCLUDED.expires_at
      WHERE administrator_factors.last_counter IS NULL`,
      [id, next.sealed, sessionId],
    );
    return result.rowCount ? { key: next.key, label: id.slice(0, 8) } : null;
  }
  const { rows } = await client.query<{
    sealed_key: string;
    last_counter: string | null;
    valid: boolean;
  }>(
    `
    SELECT sealed_key, last_counter, enrollment_session=$2 AND expires_at>clock_timestamp() AS valid
    FROM administrator_factors WHERE account_id=$1 FOR UPDATE`,
    [id, sessionId],
  );
  const factor = rows[0];
  if (!factor) return null;
  if (
    action === "factor.confirm"
      ? !factor.valid || factor.last_counter !== null
      : factor.last_counter === null
  )
    return null;
  const counter = verifyFactor(id, factor.sealed_key, code, Number(factor.last_counter ?? -1));
  if (counter === null) return null;
  if (action === "factor.remove") {
    if (required) return null;
    await client.query("DELETE FROM administrator_factors WHERE account_id=$1", [id]);
    return {};
  }
  if (action === "factor.enable" || action === "factor.disable") {
    const enabled = action === "factor.enable";
    if (enabled === required) return null;
    await client.query("UPDATE administrator_policy SET require_factor=$1 WHERE singleton", [
      enabled,
    ]);
    await client.query(
      `UPDATE sessions SET revoked_at=clock_timestamp() WHERE id<>$1 AND revoked_at IS NULL
      AND account_id IN (SELECT id FROM accounts WHERE role_id=$2)`,
      [sessionId, actor.roleId],
    );
  }
  await client.query(
    `UPDATE administrator_factors SET last_counter=$2,
    enrollment_session=NULL,expires_at=NULL WHERE account_id=$1`,
    [id, counter],
  );
  if (action === "factor.confirm" || action === "factor.generate")
    return { recoveryCodes: await replaceRecoveryCodes(client, id) };
  return {};
}
