import type { PoolClient } from "pg";
import { expect, it, vi } from "vitest";
import { applyFactor, parseFactorCommand } from "./index";
import { consumeRecoveryCode, replaceRecoveryCodes } from "./recovery";

it("keeps only account-specific digests and consumes a recovery code once", async () => {
  const values = new Set<string>();
  const query = vi.fn(async (_sql: string, args: [string, Buffer[] | Buffer | undefined]) => {
    const data = args[1];
    if (!data) values.clear();
    else if (Array.isArray(data)) {
      for (const hash of data) values.add(hash.toString("hex"));
    } else return { rowCount: Number(values.delete(data.toString("hex"))) };
    return { rowCount: 0 };
  });
  const db = { query } as unknown as PoolClient;
  const [first, second] = await replaceRecoveryCodes(db, "owner");
  if (!first || !second) throw new Error();
  expect(values.size).toBe(8);
  expect([...values].every((v) => v.length === 64)).toBe(true);
  expect(await consumeRecoveryCode(db, "other", first)).toBe(false);
  expect(await consumeRecoveryCode(db, "owner", first.toUpperCase())).toBe(true);
  expect(await consumeRecoveryCode(db, "owner", first)).toBe(false);
  await replaceRecoveryCodes(db, "owner");
  expect(await consumeRecoveryCode(db, "owner", second)).toBe(false);
});

it("limits recovery codes to pending administrator challenges under enforcement", async () => {
  const actor = {
    id: "owner",
    roleId: "admin",
    sessionId: "session",
    passwordHash: "",
    pending: false,
  };
  const command = parseFactorCommand({
    action: "factor.recover",
    password: "",
    code: "a".repeat(32),
  });
  const db = { query: vi.fn() } as unknown as PoolClient;
  expect(await applyFactor(db, actor, command, true)).toBeNull();
  expect(await applyFactor(db, { ...actor, pending: true }, command, false)).toBeNull();
  expect(
    await applyFactor(
      db,
      { ...actor, pending: true },
      { ...command, action: "factor.generate" },
      true,
    ),
  ).toBeNull();
  expect(db.query).not.toHaveBeenCalled();
  expect(() => parseFactorCommand({ ...command, action: "factor.enable" })).toThrow();
});
