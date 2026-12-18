import { describe, expect, it, vi } from "vitest";
import { recoverAccount } from "../apps/ui/scripts/recover-super-admin.mjs";
import { verifyPassword } from "../apps/ui/src/server/auth-crypto";

const account = "10000000-0000-4000-8000-000000000001";
const email = "operator@example.test";

function database(failAt = "") {
  const query = vi.fn(async (sql) => {
    if (failAt && sql.includes(failAt)) throw new Error("Simulated failure");
    if (sql.includes("SELECT a.id")) return { rows: [{ id: account }] };
    if (sql.includes("UPDATE organization_documents"))
      return { rows: [{ revision: 1, security_revision: 2 }] };
    return { rows: [] };
  });
  return { query };
}

describe("local recovery", () => {
  it("returns the new credential after committing revocation, audit and notification", async () => {
    const client = database();
    const password = await recoverAccount(client, email);
    const calls = client.query.mock.calls;
    const [sql, [hash, id]] = calls.find(([query]) => query.includes("UPDATE accounts"));
    expect(sql).toContain("must_change_password = TRUE");
    expect(id).toEqual(account);
    expect((await verifyPassword(hash, password)).valid).toBe(true);
    expect(JSON.stringify(calls).includes(password)).toBe(false);
    expect(calls.some(([query]) => query.includes("UPDATE sessions SET revoked_at"))).toBe(true);
    expect(calls.find(([sql]) => sql.startsWith("DELETE FROM administrator_factors"))?.[1]).toEqual(
      [account],
    );
    expect(calls.some(([sql]) => sql.includes("UPDATE administrator_policy"))).toBe(false);
    const audit = calls.find(([query]) => query.includes("INSERT INTO installation_audit"));
    expect(audit[1][1]).toBe(JSON.stringify([account]));
    expect(calls.at(-2)[0]).toContain("INSERT INTO server_events");
    expect(calls.at(-1)).toEqual(["COMMIT"]);
  });

  it.each(["DELETE FROM administrator_factors", "INSERT INTO installation_audit", "COMMIT"])(
    "rolls back on failure of %s",
    async (step) => {
      const client = database(step);
      await expect(recoverAccount(client, email)).rejects.toThrow("Simulated failure");
      expect(client.query.mock.calls.at(-1)).toEqual(["ROLLBACK"]);
    },
  );
});
