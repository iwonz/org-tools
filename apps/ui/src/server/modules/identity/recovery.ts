import { createHash, randomBytes } from "node:crypto";
import type { PoolClient } from "pg";

const digest = (id: string, value: string) =>
  createHash("sha256")
    .update("org-tools:recovery:" + id + ":" + value)
    .digest();

export async function replaceRecoveryCodes(client: PoolClient, id: string) {
  const values = Array.from({ length: 8 }, () => randomBytes(16).toString("hex"));
  await client.query("DELETE FROM administrator_recovery_codes WHERE account_id=$1", [id]);
  await client.query(
    "INSERT INTO administrator_recovery_codes(account_id, digest) SELECT $1, unnest($2::bytea[])",
    [id, values.map((value) => digest(id, value))],
  );
  return values.map((value) => value.match(/.{8}/gu)?.join("-") ?? value);
}

export async function consumeRecoveryCode(client: PoolClient, id: string, code: string) {
  const value = code.replace(/[\s-]/gu, "").toLowerCase();
  if (!/^[0-9a-f]{32}$/u.test(value)) return false;
  const result = await client.query(
    "DELETE FROM administrator_recovery_codes WHERE account_id=$1 AND digest=$2",
    [id, digest(id, value)],
  );
  return result.rowCount === 1;
}
