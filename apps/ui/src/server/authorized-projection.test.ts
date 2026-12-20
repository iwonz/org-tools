import type {
  Account,
  OrganizationDocument,
  OrganizationEmployee,
  PermissionGrant,
  Role,
  StoredResourcePolicy,
} from "@org-tools/types";
import { defaultAudience } from "@org-tools/types/security";
import type { Pool } from "pg";
import { describe, expect, it } from "vitest";

import { createBlankOrgToolsState } from "@/lib/org-file";
import {
  AuthorizedProjectionService,
  audienceAllows,
  authorizedProjectionCacheSizeForTests,
  clearAuthorizedProjectionCacheForTests,
  parseAccessAudience,
  projectionContext,
  type ResourcePolicyMap,
  unitAllowsEdit,
} from "@/server/authorized-projection";
import { AuthorizedProjectionCache } from "@/server/authorized-projection-cache";
import { organizationEvents } from "@/server/organization-audit";
import {
  AuthorizationDeniedError,
  authorizeOrganizationReplacement,
} from "@/server/organization-authorization";
import { buildEffectiveAccess } from "@/server/permissions";
import { mergeAuthorizedProjection } from "@/server/projection-merge";

const timestamp = "2026-09-29T00:00:00.000Z";
const uuid = (value: number) => `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;
const employeeId = uuid(1);
const hiddenEmployeeId = uuid(2);
const accountId = uuid(11);
const roleId = uuid(12);
const unitId = uuid(21);
const tagId = uuid(31);
const fieldId = uuid(41);
const templateFieldId = uuid(42);

const employee = (id: string, firstName: string): OrganizationEmployee => ({
  avatarBase64Url: null,
  birthday: null,
  createdAt: timestamp,
  customFieldValues: { [fieldId]: `${firstName} secret` },
  email: `${firstName.toLowerCase()}@example.test`,
  firstName,
  gender: "unspecified",
  id,
  lastName: "Example",
  phone: null,
  profileUrl: null,
  tags: [{ date: null, tagId }],
  updatedAt: timestamp,
  username: firstName.toLowerCase(),
});

const document = (): OrganizationDocument => {
  const state = createBlankOrgToolsState();
  state.organization.employeeFieldDefinitions = [
    {
      allowCustomOptions: false,
      id: fieldId,
      key: "privateCode",
      kind: "value",
      multiple: false,
      name: "Private code",
      options: [],
      required: false,
      valueType: "text",
    },
  ];
  state.organization.tags = [{ color: null, id: tagId, label: "Restricted" }];
  state.organization.employees = [
    employee(employeeId, "Alex"),
    employee(hiddenEmployeeId, "Blair"),
  ];
  const systemView = state.organization.views[0];
  if (!systemView) throw new Error("system view missing");
  systemView.structure.units = [
    {
      bossEmployeeId: employeeId,
      collapsed: false,
      createdAt: timestamp,
      employeeIds: [employeeId, hiddenEmployeeId],
      employeePositions: [],
      id: unitId,
      liveFilter: null,
      name: "Example Unit",
      noteMarkdown: "",
      order: 0,
      parentId: null,
      staffingSlots: [],
      updatedAt: timestamp,
      x: 0,
      y: 0,
    },
  ];
  return state.organization;
};

const role = (grants: PermissionGrant[]): Role => ({
  grants,
  id: roleId,
  name: "Example role",
  systemKey: null,
});

const account = (): Account => ({
  createdAt: timestamp,
  directGrants: [],
  email: "alex@example.test",
  employeeId,
  id: accountId,
  mustChangePassword: false,
  roleId,
  status: "active",
  updatedAt: timestamp,
});

const policy = (
  kind: StoredResourcePolicy["resourceKind"],
  id: string,
  read: boolean,
  write = read,
  hideEmployeesWhenUnread = false,
): StoredResourcePolicy => ({
  hideEmployeesWhenUnread,
  read: defaultAudience(kind, read),
  resourceId: id,
  resourceKind: kind,
  write: defaultAudience(kind, write),
});

const fakePool = (policies: StoredResourcePolicy[], linkedEmployeeIds: string[] = []): Pool =>
  ({
    query: async (sql: string) => {
      if (sql.includes("FROM resource_policies")) {
        return {
          rows: policies.map((item) => ({
            hide_employees_when_unread: item.hideEmployeesWhenUnread,
            read_audience: item.read,
            resource_id: item.resourceId,
            resource_kind: item.resourceKind,
            write_audience: item.write,
          })),
        };
      }
      if (sql.includes("FROM accounts")) {
        return { rows: linkedEmployeeIds.map((id) => ({ employee_id: id })) };
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
  }) as unknown as Pool;

describe("authorized organization projection", () => {
  it("uses metadata on hits and rejects stale or oversized entries", async () => {
    clearAuthorizedProjectionCacheForTests();
    const service = new AuthorizedProjectionService(fakePool([], []));
    const subject = { account: account(), role: role([]) };
    const organization = document();
    const version = { revision: 1, securityRevision: 2, cacheEpoch: "10" };
    let reads = 0;
    const repository = {
      version: async () => version,
      read: async () => {
        reads++;
        return { organization, ...version };
      },
    };
    const first = await service.current(subject, repository);
    const second = await service.current(subject, repository);
    expect(reads).toBe(1);
    expect(first.projection).toBe(second.projection);
    expect(Object.isFrozen(first.projection.employees[0])).toBe(true);
    expect(Object.isFrozen(organization.employees[0])).toBe(false);
    expect(() => first.projection.employees.pop()).toThrow();
    version.cacheEpoch = "11";
    expect((await service.current(subject, repository)).projection).not.toBe(first.projection);
    await service.current(
      { ...subject, account: { ...subject.account, id: uuid(66) } },
      repository,
    );
    expect(reads).toBe(3);
    const small = new AuthorizedProjectionCache(128);
    small.put("large", first);
    expect(small.size).toBe(0);
  });

  it("bounds cached projections and invalidates them by organization or security revision", async () => {
    clearAuthorizedProjectionCacheForTests();
    let queryCount = 0;
    const pool = {
      query: async (sql: string) => {
        queryCount += 1;
        if (sql.includes("FROM resource_policies") || sql.includes("FROM accounts")) {
          return { rows: [] };
        }
        throw new Error(`Unexpected query: ${sql}`);
      },
    } as unknown as Pool;
    const service = new AuthorizedProjectionService(pool);
    const input = {
      account: account(),
      organization: document(),
      organizationRevision: 1,
      cacheEpoch: "9",
      role: role([{ permission: "employee.read" as const, scope: "all" as const }]),
      securityRevision: 1,
    };

    await service.build(input);
    await service.build(input);
    expect(queryCount).toBe(2);
    await service.build({ ...input, securityRevision: 2 });
    await service.build({ ...input, organizationRevision: 2, securityRevision: 1 });
    expect(queryCount).toBe(6);
    const restricted = await service.build({ ...input, role: role([]) });
    expect(queryCount).toBe(8);
    expect(restricted.projection.employees.map((person) => person.id)).toEqual([employeeId]);

    for (let revision = 3; revision <= 70; revision += 1) {
      await service.build({ ...input, organizationRevision: revision });
    }
    expect(authorizedProjectionCacheSizeForTests()).toBe(64);
  });

  it("removes closed fields, linked email, restrictive Employees, and inaccessible identifiers", async () => {
    clearAuthorizedProjectionCacheForTests();
    const organization = document();
    const service = new AuthorizedProjectionService(
      fakePool([policy("tag", tagId, false, false, true)], [employeeId]),
    );
    expect((await service.readPolicies()).get(`tag\0${tagId}`)?.read.subjects).toEqual([]);
    const result = await service.build({
      account: account(),
      organization,
      role: role([
        { permission: "employee.read", scope: "all" },
        { permission: "unit.read", scope: "all" },
        { permission: "editor.system.read", scope: "all" },
      ]),
    });

    expect(result.projection.employees.map((item) => item.id)).toEqual([employeeId]);
    expect(result.projection.tags).toEqual([]);
    expect(result.projection.employees[0]).not.toHaveProperty("email");
    expect(result.projection.employees[0]?.customFieldValues).toEqual({});
    expect(result.projection.employees[0]).not.toHaveProperty("tags");
    expect(result.projection.employeeFieldDefinitions).toEqual([]);
    expect(result.projection.views[0]?.structure.units[0]?.employeeIds).toEqual([employeeId]);
  });

  it("removes unread Tag and custom-field references from live filters and Staffing Slots", async () => {
    clearAuthorizedProjectionCacheForTests();
    const organization = document();
    const sourceUnit = organization.views[0]?.structure.units[0];
    if (!sourceUnit) throw new Error("unit missing");
    sourceUnit.liveFilter = {
      birthday: null,
      customFields: [
        {
          fieldId,
          includeUnset: false,
          selectedValues: ["Alex secret"],
        },
      ],
      includeWithoutTags: false,
      includeWithoutUnits: false,
      query: "",
      selectedGenders: [],
      selectedPositions: [],
      selectedTags: [tagId],
      selectedUnitIds: [],
    };
    sourceUnit.staffingSlots = [
      { id: uuid(51), name: "Private opening", tags: [{ date: null, tagId }] },
    ];
    const result = await new AuthorizedProjectionService(
      fakePool([policy("employeeField", fieldId, false), policy("tag", tagId, false)]),
    ).build({
      account: account(),
      organization,
      role: role([
        { permission: "employee.read", scope: "all" },
        { permission: "unit.read", scope: "all" },
        { permission: "editor.system.read", scope: "all" },
      ]),
    });

    const projectedUnit = result.projection.views[0]?.structure.units[0];
    expect(projectedUnit?.liveFilter?.customFields).toEqual([]);
    expect(projectedUnit?.liveFilter?.selectedTags).toEqual([]);
    expect(projectedUnit?.staffingSlots[0]?.tags).toEqual([]);
  });

  it("preserves hidden source values when a projected client updates visible data", async () => {
    const organization = document();
    const sourceView = organization.views[0];
    if (!sourceView) throw new Error("view missing");
    sourceView.structure.settings.excludedEmployeeTagIds = [tagId];
    const service = new AuthorizedProjectionService(fakePool([policy("tag", tagId, false)]));
    const result = await service.build({
      account: account(),
      organization,
      role: role([
        { permission: "employee.read", scope: "all" },
        { permission: "unit.read", scope: "all" },
        { permission: "editor.system.read", scope: "all" },
      ]),
    });
    const candidate = structuredClone(organization);
    candidate.employees = result.projection.employees.map((item) => ({
      ...employee(item.id, item.firstName ?? ""),
      customFieldValues: item.customFieldValues ?? {},
      firstName: item.id === employeeId ? "Alexandra" : (item.firstName ?? ""),
      tags: item.tags ?? [],
    }));
    candidate.employeeFieldDefinitions = result.projection.employeeFieldDefinitions;
    candidate.tags = result.projection.tags;
    candidate.views = result.projection.views;
    expect(candidate.views[0]?.structure.settings.excludedEmployeeTagIds).toBeUndefined();
    const merged = mergeAuthorizedProjection({
      baseline: result.projection,
      candidate,
      current: organization,
    });
    const mergedEmployee = merged.employees.find((item) => item.id === employeeId);
    expect(merged.views[0]?.structure.settings.excludedEmployeeTagIds).toEqual([tagId]);
    expect(mergedEmployee?.firstName).toBe("Alexandra");
    expect(mergedEmployee?.customFieldValues[fieldId]).toBe("Alex secret");
  });

  it("checks computed and stored values per Employee and preserves other cards during patch", async () => {
    const organization = document();
    organization.employeeFieldDefinitions.push({
      hash: "none",
      id: templateFieldId,
      key: "summary",
      kind: "template",
      name: "Summary",
      template: "{privateCode}",
    });
    const policies = [fieldId, templateFieldId].map((id) => {
      const rule = policy("employeeField", id, false);
      rule.read.subjects = ["self"];
      return rule;
    });
    const { projection } = await new AuthorizedProjectionService(fakePool(policies)).build({
      account: account(),
      organization,
      role: role([
        { permission: "employee.read", scope: "all" },
        { permission: "unit.read", scope: "all" },
      ]),
    });
    expect(projection.employees).toHaveLength(2);
    expect(projection.employees[0]?.resolvedTemplateValues).toEqual({
      [templateFieldId]: "Alex secret",
    });
    expect(JSON.stringify(projection)).not.toContain("Blair secret");
    const candidate = structuredClone(organization);
    const other = candidate.employees[1];
    if (!other) throw new Error("Missing Employee");
    other.customFieldValues = {};
    const merged = mergeAuthorizedProjection({
      baseline: projection,
      candidate,
      current: organization,
    });
    expect(merged.employees[1]?.customFieldValues).toEqual({ [fieldId]: "Blair secret" });
  });

  it("omits identifiers of concealed managed Units from the returned access data", async () => {
    const { access, projection } = await new AuthorizedProjectionService(
      fakePool([policy("unit", unitId, false)]),
    ).build({
      account: account(),
      organization: document(),
      role: role([
        { permission: "unit.read", scope: "all" },
        { permission: "editor.system.read", scope: "all" },
      ]),
    });
    expect(JSON.stringify({ access, projection })).not.toContain(unitId);
  });

  it("resolves visible Template fields on the server without exposing their hidden sources", async () => {
    const organization = document();
    organization.employeeFieldDefinitions.push({
      hash: "none",
      id: templateFieldId,
      key: "privateSummary",
      kind: "template",
      name: "Private summary",
      template: "{firstName}: {privateCode}",
    });
    const service = new AuthorizedProjectionService(
      fakePool([
        policy("employeeField", fieldId, false),
        policy("employeeField", templateFieldId, true, false),
      ]),
    );
    const result = await service.build({
      account: account(),
      organization,
      role: role([{ permission: "employee.read", scope: "all" }]),
    });

    expect(result.projection.employeeFieldDefinitions).toEqual([
      expect.objectContaining({ id: templateFieldId, template: "" }),
    ]);
    expect(result.projection.employees[0]?.customFieldValues).toEqual({});
    expect(result.projection.employees[0]?.resolvedTemplateValues).toEqual({
      [templateFieldId]: "Alex: Alex secret",
    });

    const candidate = structuredClone(organization);
    candidate.employeeFieldDefinitions = result.projection.employeeFieldDefinitions;
    candidate.employees = result.projection.employees.map((item) => ({
      ...employee(item.id, item.firstName ?? ""),
      customFieldValues: item.customFieldValues ?? {},
      tags: item.tags ?? [],
    }));
    candidate.tags = result.projection.tags;
    candidate.views = result.projection.views;
    const merged = mergeAuthorizedProjection({
      baseline: result.projection,
      candidate,
      current: organization,
    });
    expect(
      merged.employeeFieldDefinitions.find((field) => field.id === templateFieldId),
    ).toMatchObject({ template: "{firstName}: {privateCode}" });
  });

  it("reveals an editable Template source only with model permission and write ACL", async () => {
    const organization = document();
    organization.employeeFieldDefinitions.push({
      hash: "none",
      id: templateFieldId,
      key: "privateSummary",
      kind: "template",
      name: "Private summary",
      template: "{firstName}: {privateCode}",
    });
    const service = new AuthorizedProjectionService(
      fakePool([policy("employeeField", templateFieldId, true, true)]),
    );
    const result = await service.build({
      account: account(),
      organization,
      role: role([
        { permission: "employee.read", scope: "all" },
        { permission: "employee.model.update", scope: "all" },
      ]),
    });
    expect(
      result.projection.employeeFieldDefinitions.find((field) => field.id === templateFieldId),
    ).toMatchObject({ template: "{firstName}: {privateCode}" });
  });
});

describe("write ACL enforcement", () => {
  it("applies the Tags field policy in addition to individual Tag permissions", () => {
    const current = document();
    const candidate = structuredClone(current);
    const target = candidate.employees[0];
    if (!target) throw new Error("Missing employee");
    target.tags = [];
    const editor = role([{ permission: "tag.assign", scope: "all" }]);
    const input = {
      current,
      candidate,
      role: editor,
      account: account(),
      access: buildEffectiveAccess({
        organization: current,
        directGrants: [],
        employeeId,
        role: editor,
      }),
    };
    expect(() => authorizeOrganizationReplacement({ ...input, policies: new Map() })).toThrow(
      AuthorizationDeniedError,
    );
    const grant = policy("tag", tagId, true);
    expect(() =>
      authorizeOrganizationReplacement({ ...input, policies: new Map([["tag\0" + tagId, grant]]) }),
    ).not.toThrow();
    expect(() =>
      authorizeOrganizationReplacement({
        ...input,
        policies: new Map([
          ["employeeField\0builtin:tags", policy("employeeField", "builtin:tags", true, false)],
        ]),
      }),
    ).toThrow(AuthorizationDeniedError);
  });

  it("protects Staffing Slot Tag assignments and preserves omitted Tags on edits", async () => {
    const current = document();
    const unit = current.views[0]?.structure.units[0];
    if (!unit) throw new Error("Missing Unit");
    unit.staffingSlots = [{ id: uuid(51), name: "Opening", tags: [{ date: null, tagId }] }];
    const editor = role([
      { permission: "editor.system.read", scope: "all" },
      { permission: "unit.read", scope: "all" },
      { permission: "staffingSlot.update", scope: "all" },
    ]);
    const input = {
      current,
      role: editor,
      account: account(),
      access: buildEffectiveAccess({
        organization: current,
        directGrants: [],
        employeeId,
        role: editor,
      }),
    };
    const candidate = structuredClone(current);
    const slot = candidate.views[0]?.structure.units[0]?.staffingSlots[0];
    if (!slot) throw new Error("Missing Slot");
    slot.tags = [];
    slot.name = "Revised";
    expect(() =>
      authorizeOrganizationReplacement({ ...input, candidate, policies: new Map() }),
    ).toThrow(AuthorizationDeniedError);
    const withAssignment = {
      ...input,
      access: buildEffectiveAccess({
        organization: current,
        directGrants: [{ permission: "tag.assign", scope: "all" }],
        employeeId,
        role: editor,
      }),
    };
    expect(() =>
      authorizeOrganizationReplacement({
        ...withAssignment,
        candidate,
        policies: new Map([["staffingSlot\0" + slot.id, policy("staffingSlot", slot.id, true)]]),
      }),
    ).not.toThrow();
    expect(() =>
      authorizeOrganizationReplacement({
        ...withAssignment,
        candidate,
        policies: new Map([[`tag\0${tagId}`, policy("tag", tagId, true, false)]]),
      }),
    ).toThrow(AuthorizationDeniedError);
    const { projection } = await new AuthorizedProjectionService(
      fakePool([policy("tag", tagId, false)]),
    ).build({ account: account(), organization: current, role: editor });
    const merged = mergeAuthorizedProjection({ baseline: projection, candidate, current });
    expect(merged.views[0]?.structure.units[0]?.staffingSlots[0]).toMatchObject({
      name: "Revised",
      tags: [{ date: null, tagId }],
    });
  });

  it("does not extend View creation rights to embedded Units or assignments", () => {
    const current = document();
    const source = current.views[0];
    if (!source) throw new Error("Missing view");
    const candidate = structuredClone(current);
    const view = {
      ...structuredClone(source),
      kind: "custom" as const,
      name: "Roster",
      id: uuid(80),
    };
    candidate.views.push(view);
    const unit = view.structure.units[0];
    if (!unit) throw new Error("Missing unit");
    unit.id = uuid(81);
    const check = (grants: PermissionGrant[]) => {
      const creator = role([{ permission: "view.create", scope: "all" }, ...grants]);
      authorizeOrganizationReplacement({
        account: account(),
        role: creator,
        access: buildEffectiveAccess({
          directGrants: [],
          employeeId,
          organization: current,
          role: creator,
        }),
        current,
        candidate,
        policies: new Map(),
      });
    };
    expect(() => check([])).toThrow(AuthorizationDeniedError);
    expect(() => check([{ permission: "unit.create", scope: "all" }])).toThrow(
      AuthorizationDeniedError,
    );
    view.structure.units = [];
    expect(() => check([])).not.toThrow();
  });

  it("requires Tag assignment permission when creating an Employee with Tags", () => {
    const current = document();
    const candidate = structuredClone(current);
    candidate.employees.push({ ...employee(uuid(3), "Casey"), customFieldValues: {} });
    const currentAccount = account();
    const createRole = role([{ permission: "employee.create", scope: "all" }]);
    const access = buildEffectiveAccess({
      directGrants: [],
      employeeId,
      organization: current,
      role: createRole,
    });
    expect(() =>
      authorizeOrganizationReplacement({
        access,
        account: currentAccount,
        candidate,
        current,
        policies: new Map(),
        role: createRole,
      }),
    ).toThrow(AuthorizationDeniedError);

    const allowedRole = role([
      { permission: "employee.create", scope: "all" },
      { permission: "tag.assign", scope: "all" },
    ]);
    expect(() =>
      authorizeOrganizationReplacement({
        access: buildEffectiveAccess({
          directGrants: [],
          employeeId,
          organization: current,
          role: allowedRole,
        }),
        account: currentAccount,
        candidate,
        current,
        policies: new Map(),
        role: allowedRole,
      }),
    ).not.toThrow();
  });

  it("keeps Tag creation and deletion independent from Tag order permission", () => {
    const current = document();
    const currentAccount = account();
    const created = structuredClone(current);
    created.tags.push({ color: null, id: uuid(32), label: "Created" });
    const createRole = role([{ permission: "tag.create", scope: "all" }]);
    expect(() =>
      authorizeOrganizationReplacement({
        access: buildEffectiveAccess({
          directGrants: [],
          employeeId,
          organization: current,
          role: createRole,
        }),
        account: currentAccount,
        candidate: created,
        current,
        policies: new Map(),
        role: createRole,
      }),
    ).not.toThrow();

    const sourceUnit = current.views[0]?.structure.units[0];
    if (!sourceUnit) throw new Error("unit missing");
    sourceUnit.staffingSlots = [
      { id: uuid(51), name: "Tagged slot", tags: [{ date: null, tagId }] },
    ];
    sourceUnit.liveFilter = {
      birthday: null,
      customFields: [],
      includeWithoutTags: false,
      includeWithoutUnits: false,
      query: "",
      selectedGenders: [],
      selectedPositions: [],
      selectedTags: [tagId],
      selectedUnitIds: [],
    };
    const sourceView = current.views[0];
    if (!sourceView) throw new Error("view missing");
    sourceView.structure.settings.excludedEmployeeTagIds = [tagId];
    const deleted = structuredClone(current);
    const deletedView = deleted.views[0];
    if (!deletedView) throw new Error("view missing");
    delete deletedView.structure.settings.excludedEmployeeTagIds;
    deleted.tags = [];
    deleted.employees = deleted.employees.map((item) => ({ ...item, tags: [] }));
    const deletedUnit = deleted.views[0]?.structure.units[0];
    if (!deletedUnit) throw new Error("unit missing");
    deletedUnit.bossEmployeeId = null;
    deletedUnit.employeeIds = [];
    deletedUnit.employeePositions = [];
    deletedUnit.liveFilter = null;
    deletedUnit.staffingSlots = deletedUnit.staffingSlots.map((slot) => ({ ...slot, tags: [] }));
    const deleteRole = role([{ permission: "tag.delete", scope: "all" }]);
    expect(() =>
      authorizeOrganizationReplacement({
        access: buildEffectiveAccess({
          directGrants: [],
          employeeId,
          organization: current,
          role: deleteRole,
        }),
        account: currentAccount,
        candidate: deleted,
        current,
        policies: new Map(),
        role: deleteRole,
      }),
    ).not.toThrow();
  });

  it("allows model permission to remove a field and its stored values atomically", () => {
    const current = document();
    const candidate = structuredClone(current);
    candidate.employeeFieldDefinitions = [];
    candidate.employees = candidate.employees.map((item) => ({
      ...item,
      customFieldValues: {},
    }));
    const currentRole = role([{ permission: "employee.model.update", scope: "all" }]);
    expect(() =>
      authorizeOrganizationReplacement({
        access: buildEffectiveAccess({
          directGrants: [],
          employeeId,
          organization: current,
          role: currentRole,
        }),
        account: account(),
        candidate,
        current,
        policies: new Map([
          [`employeeField\0${fieldId}`, policy("employeeField", fieldId, true, true)],
        ]) as ResourcePolicyMap,
        role: currentRole,
      }),
    ).not.toThrow();
  });

  it("requires assignment permission for Employees embedded in a new Unit", () => {
    const current = document();
    const candidate = structuredClone(current);
    const source = current.views[0]?.structure.units[0];
    if (!source) throw new Error("unit missing");
    candidate.views[0]?.structure.units.push({
      ...structuredClone(source),
      bossEmployeeId: null,
      id: uuid(22),
      name: "New Unit",
      parentId: source.id,
    });
    const currentAccount = account();
    const createRole = role([{ permission: "unit.create", scope: "all" }]);
    expect(() =>
      authorizeOrganizationReplacement({
        access: buildEffectiveAccess({
          directGrants: [],
          employeeId,
          organization: current,
          role: createRole,
        }),
        account: currentAccount,
        candidate,
        current,
        policies: new Map(),
        role: createRole,
      }),
    ).toThrow(AuthorizationDeniedError);
  });

  it("authorizes final assignment removal from the pre-mutation managed branch", () => {
    const current = document();
    const candidate = structuredClone(current);
    const targetUnit = candidate.views[0]?.structure.units[0];
    if (!targetUnit) throw new Error("unit missing");
    targetUnit.bossEmployeeId = null;
    targetUnit.employeeIds = targetUnit.employeeIds.filter((id) => id !== employeeId);
    targetUnit.employeePositions = targetUnit.employeePositions.filter(
      (position) => position.employeeId !== employeeId,
    );
    const currentRole = role([
      { permission: "employee.assignments.update", scope: "managedSubtree" },
      { permission: "unit.boss.assign", scope: "managedSubtree" },
    ]);
    const currentAccount = account();
    const before = structuredClone(current);

    expect(() =>
      authorizeOrganizationReplacement({
        access: buildEffectiveAccess({
          directGrants: [],
          employeeId,
          organization: current,
          role: currentRole,
        }),
        account: currentAccount,
        candidate,
        current,
        policies: new Map(),
        role: currentRole,
      }),
    ).not.toThrow();

    const unauthorizedAccount = { ...currentAccount, employeeId: hiddenEmployeeId };
    expect(() =>
      authorizeOrganizationReplacement({
        access: buildEffectiveAccess({
          directGrants: [],
          employeeId: hiddenEmployeeId,
          organization: current,
          role: currentRole,
        }),
        account: unauthorizedAccount,
        candidate,
        current,
        policies: new Map(),
        role: currentRole,
      }),
    ).toThrow(AuthorizationDeniedError);
    expect(current).toEqual(before);
  });

  it("preserves hidden collection order when a Manager patches a managed Unit", async () => {
    const current = document();
    const visibleTagId = uuid(32);
    current.tags.unshift({ color: null, id: visibleTagId, label: "Visible" });
    current.employees[0]?.tags.unshift({ date: null, tagId: visibleTagId });
    const currentRole = role([
      { permission: "employee.read", scope: "all" },
      { permission: "unit.read", scope: "all" },
      { permission: "editor.system.read", scope: "all" },
      { permission: "unit.update", scope: "managedSubtree" },
    ]);
    const currentAccount = account();
    const restrictiveTag = policy("tag", tagId, false, false, true);
    const pool = fakePool([restrictiveTag]);
    const result = await new AuthorizedProjectionService(pool).build({
      account: currentAccount,
      organization: current,
      role: currentRole,
    });
    const candidate = structuredClone(current);
    candidate.employeeFieldDefinitions = result.projection.employeeFieldDefinitions;
    candidate.employees = result.projection.employees.map((item) => ({
      ...employee(item.id, item.firstName ?? ""),
      customFieldValues: item.customFieldValues ?? {},
      tags: item.tags ?? [],
    }));
    candidate.tags = result.projection.tags;
    candidate.views = result.projection.views;
    const target = candidate.views[0]?.structure.units[0];
    if (!target) throw new Error("unit missing");
    target.name = "Managed Unit";
    const merged = mergeAuthorizedProjection({
      baseline: result.projection,
      candidate,
      current,
    });

    expect(merged.tags.map((tag) => tag.id)).toEqual(current.tags.map((tag) => tag.id));
    expect(merged.employees[0]?.tags).toEqual(current.employees[0]?.tags);
    expect(() =>
      authorizeOrganizationReplacement({
        access: buildEffectiveAccess({
          directGrants: [],
          employeeId,
          organization: current,
          role: currentRole,
        }),
        account: currentAccount,
        candidate: merged,
        current,
        policies: new Map([
          ["tag\0" + tagId, restrictiveTag],
          ["unit\0" + target.id, policy("unit", target.id, true)],
        ]) as ResourcePolicyMap,
        role: currentRole,
      }),
    ).not.toThrow();
  });

  it("allows field editing only with its write audience, without a second permission", () => {
    const current = document();
    const candidate = structuredClone(current);
    const target = candidate.employees.find((item) => item.id === employeeId);
    if (!target) throw new Error("employee missing");
    target.firstName = "Changed";
    const currentRole = role([]);
    const currentAccount = account();
    const access = buildEffectiveAccess({
      directGrants: [],
      employeeId,
      organization: current,
      role: currentRole,
    });
    const denied = new Map([
      [
        `employeeField\0builtin:firstName`,
        policy("employeeField", "builtin:firstName", true, false),
      ],
    ]) as ResourcePolicyMap;
    expect(() =>
      authorizeOrganizationReplacement({
        access,
        account: currentAccount,
        candidate,
        current,
        policies: denied,
        role: currentRole,
      }),
    ).toThrow(AuthorizationDeniedError);

    const allowed = new Map([
      [
        `employeeField\0builtin:firstName`,
        policy("employeeField", "builtin:firstName", true, true),
      ],
    ]) as ResourcePolicyMap;
    expect(() =>
      authorizeOrganizationReplacement({
        access,
        account: currentAccount,
        candidate,
        current,
        policies: allowed,
        role: currentRole,
      }),
    ).not.toThrow();
  });
});

describe("relationship decisions", () => {
  const organization = document();
  const actor = account();
  const employeeRole = role([]);
  const context = projectionContext(
    organization,
    actor,
    buildEffectiveAccess({ organization, role: employeeRole, employeeId, directGrants: [] }),
    employeeRole,
  );
  it("uses one relationship per card even with several memberships", () => {
    const multiple = document();
    const units = multiple.views[0]?.structure.units;
    if (!units?.[0]) throw new Error("Missing unit");
    units.push({ ...units[0], id: uuid(62), bossEmployeeId: null });
    const ctx = projectionContext(multiple, actor, context.access, employeeRole);
    for (const [id, subject] of [
      [employeeId, "self"],
      [hiddenEmployeeId, "manager"],
      [uuid(60), "colleague"],
    ] as const) {
      for (const row of ["self", "manager", "colleague"] as const)
        expect(audienceAllows({ subjects: [row], userIds: [] }, ctx, { employeeId: id })).toBe(
          row === subject,
        );
      expect(audienceAllows({ subjects: [], userIds: [actor.id] }, ctx, { employeeId: id })).toBe(
        true,
      );
    }
    expect(audienceAllows({ subjects: ["colleague"], userIds: [] }, ctx)).toBe(false);
  });
  it("applies team relationships, slot inheritance and checks every ancestor", () => {
    const units = new Map([
      [unitId, { id: unitId, parentId: null }],
      [uuid(74), { id: uuid(74), parentId: unitId }],
    ]);
    const member = projectionContext(
      organization,
      { ...actor, employeeId: hiddenEmployeeId },
      context.access,
      employeeRole,
    );
    const permissions: ResourcePolicyMap = new Map();
    expect(unitAllowsEdit(permissions, context, units, unitId)).toBe(false);
    const parent = policy("unit", unitId, true, false);
    parent.write.subjects = ["member"];
    permissions.set("unit\0" + unitId, parent);
    expect(unitAllowsEdit(permissions, context, units, unitId)).toBe(false);
    expect(unitAllowsEdit(permissions, member, units, unitId, uuid(71))).toBe(true);
    permissions.set("staffingSlot\0" + uuid(71), policy("staffingSlot", uuid(71), true, false));
    expect(unitAllowsEdit(permissions, member, units, unitId, uuid(71))).toBe(false);
    expect(unitAllowsEdit(permissions, context, units, uuid(74))).toBe(false);
  });
  it("rejects obsolete or inapplicable subjects", () => {
    for (const subject of ["managedSubtree", "self", "member", "manager", "colleague"])
      expect(() => parseAccessAudience({ subjects: [subject], userIds: [] }, "view")).toThrow();
    expect(() => parseAccessAudience({ subjects: ["self", "self"], userIds: [] }, "tag")).toThrow();
  });
  it("records scoped changes without their values", () => {
    const next = structuredClone(organization);
    const unit = next.views[0]?.structure.units[0];
    if (!unit || !next.employees[0]) throw new Error("Missing data");
    next.employees[0].phone = "+1-202-555-0114";
    unit.employeeIds = [];
    unit.staffingSlots = [{ id: uuid(72), name: "Opening", tags: [] }];
    next.tags = [];
    next.employeeFieldDefinitions = [];
    expect(organizationEvents(organization, next)).toEqual([
      { action: "employee.update", targetIds: [employeeId] },
      { action: "field.delete", targetIds: [fieldId] },
      { action: "tag.delete", targetIds: [tagId] },
      { action: "unit.update", targetIds: [unit.id] },
      { action: "slot.create", targetIds: [uuid(72)] },
      { action: "assignments.update", targetIds: [unit.id] },
    ]);
  });
});
