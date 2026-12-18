import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { readAuditPage } from "@/server/audit-query";

describe("audit queries", () => {
  it.each([
    "actor=missing",
    "result=other",
    "action=bad%20code",
    "date=2026-02-29",
    "before=0",
    "date=2026-12",
    "limit=500",
    "result=allowed&result=failed",
    "q=" + "x".repeat(129),
  ])("rejects invalid filter %s before querying", async (input) => {
    const query = vi.fn();
    await expect(
      readAuditPage({ query } as unknown as Pool, new URLSearchParams(input)),
    ).rejects.toThrow(SyntaxError);
    expect(query).not.toHaveBeenCalled();
  });
  it("uses the unified history for both the cursor and the page", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [] });
    const before = "10000000-0000-4000-8000-000000000001";
    await readAuditPage({ query } as unknown as Pool, new URLSearchParams({ before }));
    expect(query.mock.calls[0]?.[0].match(/FROM audit_history/g)).toHaveLength(2);
    expect(query.mock.calls[0]?.[1]).toEqual([before]);
  });

  it("binds UTC bounds and literal search terms and limits the page", async () => {
    const rows = Array.from({ length: 26 }, (_, i) => ({ id: String(i) }));
    const query = vi.fn().mockResolvedValue({ rows });
    const params = new URLSearchParams({ actor: "unknown", date: "2024-02-29", q: "sample_%" });
    const result = await readAuditPage({ query } as unknown as Pool, params);
    expect(result).toEqual({ events: rows.slice(0, 25), next: "24" });
    expect(query).toHaveBeenCalledWith(expect.stringContaining("actor_account_id IS NULL"), [
      "2024-02-29T00:00:00.000Z",
      "2024-03-01T00:00:00.000Z",
      "sample_%",
    ]);
    expect(query.mock.calls[0]?.[0]).not.toContain("sample_%");
  });
});
