import type { Pool, PoolClient } from "pg";
import { describe, expect, it, vi } from "vitest";
import { createBlankOrgToolsState } from "@/lib/org-file";
import { syncEmployeeIdentities } from "@/server/modules/state";
import { OrganizationRepository } from "@/server/organization-repository";

const employee = (i: number) => ({
  id: `10000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
  email: `person${i}@example.test`,
});
const [a, b, c, d] = [employee(1), employee(2), employee(3), employee(4)] as const;
const database = (linked?: string) => {
  const query = vi.fn().mockResolvedValue({ rows: linked ? [{ employee_id: linked }] : [] });
  return { query, client: { query } as unknown as PoolClient };
};

describe("identity statement budget", () => {
  it("skips all synchronization statements for an unchanged 20,000-person roster", async () => {
    const { query, client } = database();
    const roster = Array.from({ length: 20_000 }, (_, i) => employee(i));
    await syncEmployeeIdentities(
      client,
      roster,
      roster
        .map((row) => ({
          ...row,
          email: row.email.toUpperCase(),
        }))
        .reverse(),
    );
    expect(query.mock.calls.length).toBe(0);
  });

  it("inserts 20,000 new identities as one pair of typed arrays", async () => {
    const { query, client } = database();
    const roster = Array.from({ length: 20_000 }, (_, i) => employee(i));
    await syncEmployeeIdentities(client, [], roster);
    expect(query.mock.calls.length).toBe(1);
    expect(query.mock.calls[0]?.[1][0]).toHaveLength(roster.length);
    expect(query.mock.calls[0]?.[1][1]).toHaveLength(roster.length);
  });

  it("handles swaps, additions and removals together without rewriting the fourth row", async () => {
    const { query, client } = database();
    const added = { id: employee(5).id, email: null };
    await syncEmployeeIdentities(
      client,
      [a, b, c, d],
      [{ ...a, email: b.email }, { ...b, email: a.email }, added, d],
    );
    expect(query).toHaveBeenCalledTimes(3);
    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining("FROM accounts"), [
      [a.id, b.id, c.id],
    ]);
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("DELETE FROM employee_identities"),
      [[a.id, b.id, c.id]],
    );
    expect(query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining("INSERT INTO employee_identities"),
      [
        [a.id, b.id, added.id],
        [b.email, a.email, null],
      ],
    );
  });

  it("rejects normalized duplicates before querying", async () => {
    const { query, client } = database();
    await expect(
      syncEmployeeIdentities(client, [a], [a, { ...b, email: " PERSON1＠EXAMPLE.TEST " }]),
    ).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });

  it.each([[], [{ ...a, email: null }]])("preserves a linked identity", async (...next) => {
    const { client, query } = database(a.id);
    await expect(syncEmployeeIdentities(client, [a], next)).rejects.toThrow();
    expect(query).toHaveBeenCalledTimes(1);
  });
});

it("records UI event revisions without reading a second document", async () => {
  const query = vi.fn().mockResolvedValue({ rows: [{ id: "42" }], rowCount: 1 });
  const pool = { connect: async () => ({ query, release: vi.fn() }) } as unknown as Pool;
  const result = await new OrganizationRepository(pool).writeUi(
    a.id,
    b.id,
    createBlankOrgToolsState().ui,
  );
  expect(result.eventId).toBe("42");
  const statements = query.mock.calls.map(([sql]) => sql).join(" ");
  expect(statements).not.toMatch(/organization_json|bootstrap_ui_json/);
  expect(statements).toMatch(/SELECT revision, security_revision, 'ui'/);
});
