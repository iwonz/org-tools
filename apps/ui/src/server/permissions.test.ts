import type { OrganizationDocument, Role } from "@org-tools/types";
import { PERMISSIONS } from "@org-tools/types/security";
import { describe, expect, it } from "vitest";

import { createBlankOrgToolsState } from "@/lib/org-file";
import {
  allowedPermissionScopes,
  buildEffectiveAccess,
  EMPLOYEE_ROLE_ID,
  hasPermission,
  isValidPermissionGrant,
} from "@/server/permissions";

const managerRole: Role = {
  grants: [{ permission: "employee.update", scope: "managedSubtree" }],
  id: EMPLOYEE_ROLE_ID,
  name: "Employee",
  systemKey: "employee",
};

describe("permission evaluation", () => {
  it.each(PERMISSIONS)("isolates %s across role and account grants", (permission) => {
    const organization = createBlankOrgToolsState().organization;
    const grant = { permission, scope: "all" as const };
    for (const direct of [true, false]) {
      const access = buildEffectiveAccess({
        organization,
        employeeId: null,
        role: { ...managerRole, systemKey: null, grants: direct ? [] : [grant] },
        directGrants: direct ? [grant] : [],
      });
      expect(access.isSuperAdmin).toBe(false);
      const permitted = PERMISSIONS.filter((key) => hasPermission(access, key));
      const reserved = ["backup.create", "backup.restore", "editorImageExport.exportAs"];
      expect(permitted).toEqual(reserved.includes(permission) ? [] : [permission]);
    }
  });

  it("combines role and direct grants without promoting self access or invalid scopes", () => {
    const organization = createBlankOrgToolsState().organization;
    const employeeId = "20000000-0000-4000-8000-000000000001";
    const access = buildEffectiveAccess({
      organization,
      employeeId,
      role: {
        ...managerRole,
        systemKey: null,
        grants: [{ permission: "employee.read", scope: "all" }],
      },
      directGrants: [
        { permission: "employee.read", scope: "all" },
        { permission: "employee.update", scope: "self" },
        { permission: "backup.restore", scope: "self" },
      ],
    });
    expect(access.grants).toHaveLength(2);
    expect(hasPermission(access, "employee.read")).toBe(true);
    expect(
      hasPermission(access, "employee.update", { employeeId, selfEmployeeId: employeeId }),
    ).toBe(true);
    expect(
      hasPermission(access, "employee.update", {
        employeeId: "20000000-0000-4000-8000-000000000002",
        selfEmployeeId: employeeId,
      }),
    ).toBe(false);
    expect(
      hasPermission(access, "backup.restore", { employeeId, selfEmployeeId: employeeId }),
    ).toBe(false);
  });

  it("restricts global permission scopes", () => {
    expect(allowedPermissionScopes("backup.restore")).toEqual(["all"]);
    expect(allowedPermissionScopes("calendar.read")).toEqual(["all"]);
    expect(allowedPermissionScopes("dataDownload.create")).toEqual(["all"]);
    expect(allowedPermissionScopes("editorImageExport.create")).toEqual(["all"]);
    expect(allowedPermissionScopes("editorImageExport.exportAs")).toEqual(["all"]);
    expect(allowedPermissionScopes("view.read")).toEqual(["all"]);
    expect(allowedPermissionScopes("unit.update")).toEqual([
      "managedDirect",
      "managedSubtree",
      "all",
    ]);
  });

  it("reserves export-as access for the Super Administrator bypass", () => {
    expect(isValidPermissionGrant({ permission: "editorImageExport.exportAs", scope: "all" })).toBe(
      false,
    );
    const state = createBlankOrgToolsState();
    const access = buildEffectiveAccess({
      directGrants: [],
      employeeId: null,
      organization: state.organization,
      role: {
        grants: [],
        id: "00000000-0000-4000-8000-000000000001",
        name: "Super Administrator",
        systemKey: "superAdmin",
      },
    });
    expect(hasPermission(access, "editorImageExport.exportAs")).toBe(true);
  });

  it("derives Manager scope only from system View leadership", () => {
    const state = createBlankOrgToolsState();
    const rootId = "10000000-0000-4000-8000-000000000001";
    const childId = "10000000-0000-4000-8000-000000000002";
    const employeeId = "20000000-0000-4000-8000-000000000001";
    const systemView = state.organization.views[0];
    if (!systemView) throw new Error("Missing system View.");
    systemView.structure.units = [
      {
        bossEmployeeId: employeeId,
        collapsed: false,
        createdAt: new Date(0).toISOString(),
        employeeIds: [],
        employeePositions: [],
        id: rootId,
        liveFilter: null,
        name: "Root",
        noteMarkdown: "",
        order: 0,
        parentId: null,
        staffingSlots: [],
        updatedAt: new Date(0).toISOString(),
        x: 0,
        y: 0,
      },
      {
        bossEmployeeId: null,
        collapsed: false,
        createdAt: new Date(0).toISOString(),
        employeeIds: [],
        employeePositions: [],
        id: childId,
        liveFilter: null,
        name: "Child",
        noteMarkdown: "",
        order: 1,
        parentId: rootId,
        staffingSlots: [],
        updatedAt: new Date(0).toISOString(),
        x: 0,
        y: 0,
      },
    ];
    const access = buildEffectiveAccess({
      directGrants: [{ permission: "unit.update", scope: "managedDirect" }],
      employeeId,
      organization: state.organization as OrganizationDocument,
      role: managerRole,
    });
    expect(access.managedDirectUnitIds).toEqual([rootId]);
    expect(access.managedSubtreeUnitIds).toEqual([rootId, childId]);
    expect(hasPermission(access, "employee.update", { unitId: childId })).toBe(true);
    expect(hasPermission(access, "unit.update", { unitId: rootId })).toBe(true);
    expect(hasPermission(access, "unit.update", { unitId: childId })).toBe(false);
  });

  it("does not elevate a Manager without a managed Unit", () => {
    const state = createBlankOrgToolsState();
    const access = buildEffectiveAccess({
      directGrants: [],
      employeeId: "20000000-0000-4000-8000-000000000001",
      organization: state.organization,
      role: managerRole,
    });
    expect(hasPermission(access, "employee.update", { unitId: "missing" })).toBe(false);
  });
});
