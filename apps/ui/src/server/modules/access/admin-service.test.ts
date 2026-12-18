import type { AdminCommand } from "@org-tools/types";
import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedSession } from "@/server/auth-service";
import { EMPLOYEE_ROLE_ID, SUPER_ADMIN_ROLE_ID } from "@/server/permissions";
import { AdminService } from "./index";

const id = "10000000-0000-4000-8000-000000000001";
const session = {
  account: { id },
  role: { systemKey: "superAdmin" },
  sessionId: "session",
} as AuthenticatedSession;
const revoke = { type: "user.sessions.revoke", accountId: id } as const;

function arrange(failAt?: string) {
  const release = vi.fn();
  const query = vi.fn(async (sql: string, _params?: unknown[]) => {
    if (failAt && sql.includes(failAt)) throw new Error("failed statement");
    if (sql.includes("RETURNING revision"))
      return { rowCount: 1, rows: [{ revision: "4", security_revision: "5" }] };
    if (sql.includes("SELECT manual"))
      return { rowCount: 1, rows: [{ manual: false, approval: true }] };
    if (sql.includes("SELECT role_id::text"))
      return { rowCount: 1, rows: [{ role_id: EMPLOYEE_ROLE_ID, status: "active" }] };
    return { rowCount: 1, rows: [{ id, system_key: "superAdmin" }] };
  });
  const connect = vi.fn(async () => ({ query, release }));
  const service = new AdminService({ connect } as unknown as Pool);
  const calls = (fragment: string) => query.mock.calls.filter(([sql]) => sql.includes(fragment));
  return { service, connect, release, calls, query };
}

describe("Administration transaction", () => {
  it("requires the administrator before opening a write transaction", async () => {
    const { service, connect } = arrange();
    await expect(
      service.execute({ ...session, role: { ...session.role, systemKey: "employee" } }, revoke),
    ).rejects.toThrow();
    expect(connect).not.toHaveBeenCalled();
  });
  it.each(["INSERT INTO audit_events", "INSERT INTO server_events"])(
    "rolls back if %s fails",
    async (step) => {
      const { service, calls, release, query } = arrange(step);
      await expect(service.execute(session, revoke)).rejects.toThrow("failed statement");
      expect(calls("UPDATE sessions")).toHaveLength(1);
      expect(calls("COMMIT")).toHaveLength(0);
      expect(query.mock.calls.at(-1)).toEqual(["ROLLBACK"]);
      expect(release).toHaveBeenCalledOnce();
    },
  );
  it("records a created account separately from its one-time credential", async () => {
    const { service, calls, query } = arrange();
    const result = await service.execute(session, {
      type: "user.create",
      email: "user@example.test",
      employeeId: null,
      roleId: SUPER_ADMIN_ROLE_ID,
    });
    const account = calls("INSERT INTO accounts")[0]?.[1]?.[0];
    const audit = calls("INSERT INTO audit_events");
    expect(typeof account).toBe("string");
    expect(audit).toHaveLength(1);
    expect(audit[0]?.[1]?.slice(1, 4)).toEqual([id, "user.create", JSON.stringify([account])]);
    expect(!!result.temporaryPassword).toBe(true);
    expect(JSON.stringify(query.mock.calls).includes(result.temporaryPassword ?? "")).toBe(false);
    expect(calls("INSERT INTO server_events")).toHaveLength(1);
    expect(query.mock.calls.at(-1)).toEqual(["COMMIT"]);
  });
  it("keeps a review decision distinct from the command discriminator", async () => {
    const { service, calls } = arrange();
    await service.execute(session, { type: "registration.decide", id, approve: false });
    expect(calls("INSERT INTO audit_events")[0]?.[1]?.slice(1, 4)).toEqual([
      id,
      "registration.reject",
      JSON.stringify([id]),
    ]);
    expect(calls("security_revision = security_revision + 1")).toHaveLength(1);
  });
  it("replaces grants in one insert while retaining the last administrator lock", async () => {
    const { service, calls } = arrange();
    const command: AdminCommand = {
      type: "user.access.update",
      accountId: id,
      roleId: SUPER_ADMIN_ROLE_ID,
      directGrants: [
        { permission: "calendar.read", scope: "all" },
        { permission: "employee.read", scope: "self" },
      ],
    };
    await service.execute(session, command);
    expect(calls("org-tools:last-super-admin")).toHaveLength(1);
    const writes = calls("INSERT INTO account_grants");
    expect(writes).toHaveLength(1);
    expect(writes[0]?.[1]).toEqual([id, ["calendar.read", "employee.read"], ["all", "self"]]);
  });
});
