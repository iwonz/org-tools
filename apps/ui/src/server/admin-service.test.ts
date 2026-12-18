import { describe, expect, it } from "vitest";

import { parseAdminCommand } from "@/server/modules/access";

const accountId = "00000000-0000-4000-8000-000000000010";
const roleId = "00000000-0000-4000-8000-000000000020";

describe("administration command parser", () => {
  it.each(["backup.create", "backup.restore"])("keeps %s out of direct grants", (permission) => {
    expect(() =>
      parseAdminCommand({
        type: "user.access.update",
        accountId,
        roleId,
        directGrants: [{ permission, scope: "all" }],
      }),
    ).toThrow(SyntaxError);
  });

  it("rejects role mutation and preserves individual operations", () => {
    expect(() =>
      parseAdminCommand({ type: "role.update", roleId, name: "Employee", grants: [] }),
    ).toThrow();
    const command = {
      type: "user.access.update",
      roleId,
      accountId,
      directGrants: [{ permission: "unit.create", scope: "managedDirect" }],
    };
    expect(parseAdminCommand(command)).toEqual(command);
  });

  it("rejects unknown keys, malformed identifiers, and invalid scopes", () => {
    for (const value of [
      { accountId, active: true, type: "user.active.update", unexpected: true },
      { accountId: "not-an-id", active: true, type: "user.active.update" },
      {
        directGrants: [{ permission: "backup.create", scope: "managedSubtree" }],
        accountId,
        roleId,
        type: "user.access.update",
      },
      {
        directGrants: [{ permission: "editorImageExport.exportAs", scope: "all" }],
        accountId,
        roleId,
        type: "user.access.update",
      },
      { type: "unknown.command" },
    ]) {
      expect(() => parseAdminCommand(value)).toThrow(SyntaxError);
    }
  });

  it("validates exact policy audiences", () => {
    const audience = {
      subjects: ["manager"],
      userIds: [accountId],
    };
    expect(
      parseAdminCommand({
        hideEmployeesWhenUnread: true,
        read: audience,
        resourceId: "tag-id",
        resourceKind: "tag",
        type: "policy.update",
        write: audience,
      }),
    ).toMatchObject({ resourceKind: "tag", type: "policy.update" });
    expect(() =>
      parseAdminCommand({
        hideEmployeesWhenUnread: false,
        read: { ...audience, leaked: true },
        resourceId: "tag-id",
        resourceKind: "tag",
        type: "policy.update",
        write: audience,
      }),
    ).toThrow();
  });
});
