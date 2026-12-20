import type {
  AccessAudience,
  Account,
  AuthorizedEmployee,
  AuthorizedOrganizationProjection,
  EffectiveAccess,
  Employee,
  OrganizationDocument,
  OrgEditorAnchorOwner,
  OrgToolsViewDocument,
  ResourcePolicyKind,
  Role,
  StoredResourcePolicy,
  UnitId,
} from "@org-tools/types";
import {
  type AccessSubject,
  RESOURCE_SUBJECTS,
  type WritableResources,
} from "@org-tools/types/security";
import type { Pool, PoolClient } from "pg";

import { evaluateCustomEmployeeFields } from "@/lib/custom-employee-fields";
import {
  AuthorizedProjectionCache,
  type ProjectionResult,
  type ProjectionSubject,
  projectionKey,
} from "@/server/authorized-projection-cache";
import { getDatabasePool } from "@/server/database";

import { buildEffectiveAccess, hasPermission } from "@/server/permissions";

const BUILT_IN_EMPLOYEE_FIELDS = [
  "avatarBase64Url",
  "birthday",
  "email",
  "firstName",
  "gender",
  "lastName",
  "phone",
  "profileUrl",
  "username",
] as const;

type PolicyRow = {
  hide_employees_when_unread: boolean;
  read_audience: unknown;
  resource_id: string;
  resource_kind: ResourcePolicyKind;
  write_audience: unknown;
};

export type ProjectionContext = {
  directReports: Set<string>;
  unitRoles: Map<string, AccessSubject>;
  access: EffectiveAccess;
  account: Account;
  role: Role;
};

export type ResourcePolicyMap = Map<string, StoredResourcePolicy>;

type CurrentVersion = {
  revision: number;
  securityRevision: number;
  cacheEpoch?: string | undefined;
};
type ProjectionReader = {
  version(): Promise<CurrentVersion>;
  read(): Promise<CurrentVersion & { organization: OrganizationDocument }>;
};

const projectionCache = new AuthorizedProjectionCache();

export class InvalidPolicyError extends SyntaxError {
  constructor() {
    super("Stored access policy is invalid.");
    this.name = "InvalidPolicyError";
  }
}

const strings = (value: unknown): string[] => {
  if (
    !Array.isArray(value) ||
    value.some((entry) => typeof entry !== "string") ||
    new Set(value).size !== value.length
  ) {
    throw new InvalidPolicyError();
  }
  return value;
};

export const parseAccessAudience = (value: unknown, kind: ResourcePolicyKind): AccessAudience => {
  if (
    !value ||
    typeof value !== "object" ||
    Object.keys(value).sort().join(",") !== "subjects,userIds"
  )
    throw new InvalidPolicyError();
  const input = value as Record<string, unknown>;
  const subjects = strings(input.subjects) as AccessSubject[];
  const userIds = strings(input.userIds);
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
  if (
    subjects.some((id) => !RESOURCE_SUBJECTS[kind]?.includes(id)) ||
    userIds.some((id) => !uuidPattern.test(id))
  )
    throw new InvalidPolicyError();
  return { subjects, userIds };
};

const policyKey = (kind: ResourcePolicyKind, id: string): string => `${kind}\0${id}`;

const parsePolicies = (rows: readonly PolicyRow[]): ResourcePolicyMap =>
  new Map(
    rows.map((row) => {
      const policy: StoredResourcePolicy = {
        hideEmployeesWhenUnread: row.hide_employees_when_unread,
        read: parseAccessAudience(row.read_audience, row.resource_kind),
        resourceId: row.resource_id,
        resourceKind: row.resource_kind,
        write: parseAccessAudience(row.write_audience, row.resource_kind),
      };
      return [policyKey(row.resource_kind, row.resource_id), policy];
    }),
  );

const membershipIndex = (organization: OrganizationDocument): Map<string, UnitId[]> => {
  const result = new Map<string, UnitId[]>();
  const systemView = organization.views.find((view) => view.kind === "system");
  for (const unit of systemView?.structure.units ?? []) {
    const employeeIds = new Set([
      ...unit.employeeIds,
      ...unit.employeePositions.map((position) => position.employeeId),
      ...(unit.bossEmployeeId ? [unit.bossEmployeeId] : []),
    ]);
    for (const employeeId of employeeIds) {
      const current = result.get(employeeId) ?? [];
      if (!current.includes(unit.id)) current.push(unit.id);
      result.set(employeeId, current);
    }
  }
  return result;
};

export function projectionContext(
  organization: OrganizationDocument,
  account: Account,
  access: EffectiveAccess,
  role: Role,
): ProjectionContext {
  const unitRoles = new Map<string, AccessSubject>();
  const directReports = new Set<string>();
  const id = account.employeeId;
  if (id)
    for (const view of organization.views)
      for (const unit of view.structure.units) {
        const leader = unit.bossEmployeeId === id;
        if (leader && view.kind === "system") {
          for (const employee of unit.employeeIds) directReports.add(employee);
          for (const position of unit.employeePositions) directReports.add(position.employeeId);
        }
        if (leader) unitRoles.set(unit.id, "manager");
        else if (
          unit.employeeIds.includes(id) ||
          unit.employeePositions.some((p) => p.employeeId === id)
        )
          unitRoles.set(unit.id, "member");
      }
  return { account, access, role, unitRoles, directReports };
}

export const audienceAllows = (
  audience: AccessAudience,
  context: ProjectionContext,
  resource?: { employeeId?: string; unitId?: UnitId },
): boolean => {
  if (
    context.access.isSuperAdmin ||
    audience.userIds.includes(context.account.id) ||
    audience.subjects.includes("everyone") ||
    audience.subjects.length === 3
  )
    return true;
  if (resource?.employeeId) {
    const subject =
      resource.employeeId === context.account.employeeId
        ? "self"
        : context.directReports.has(resource.employeeId)
          ? "manager"
          : "colleague";
    return audience.subjects.includes(subject);
  }
  return (
    !!resource?.unitId &&
    audience.subjects.includes(context.unitRoles.get(resource.unitId) ?? "colleague")
  );
};

const policyAllows = (
  policies: ResourcePolicyMap,
  kind: ResourcePolicyKind,
  id: string,
  context: ProjectionContext,
  resource?: { employeeId?: string; unitId?: UnitId },
  fallback = true,
): boolean => {
  const policy = policies.get(policyKey(kind, id));
  return policy
    ? audienceAllows(policy.read, context, resource)
    : fallback || context.access.isSuperAdmin;
};

const policyAllowsForEmployee = (
  policies: ResourcePolicyMap,
  kind: ResourcePolicyKind,
  id: string,
  context: ProjectionContext,
  employeeId: string,
  fallback: boolean,
): boolean => policyAllows(policies, kind, id, context, { employeeId }, fallback);

export const resourcePolicyAllowsWrite = (
  policies: ResourcePolicyMap,
  kind: ResourcePolicyKind,
  id: string,
  context: ProjectionContext,
  resource?: { employeeId?: string; unitId?: UnitId },
  fallback = true,
): boolean => {
  const policy = policies.get(policyKey(kind, id));
  return policy
    ? audienceAllows(policy.write, context, resource)
    : fallback || context.access.isSuperAdmin;
};

const employeePermissionAllows = (
  context: ProjectionContext,
  employeeId: string,
  unitIds: readonly UnitId[],
): boolean => {
  if (
    hasPermission(context.access, "employee.read", {
      employeeId,
      selfEmployeeId: context.account.employeeId,
    })
  ) {
    return true;
  }
  return unitIds.some((unitId) =>
    hasPermission(context.access, "employee.read", {
      employeeId,
      selfEmployeeId: context.account.employeeId,
      unitId,
    }),
  );
};

const visibleUnits = (
  view: OrgToolsViewDocument,
  policies: Map<string, StoredResourcePolicy>,
  context: ProjectionContext,
): Set<UnitId> => {
  const byId = new Map(view.structure.units.map((unit) => [unit.id, unit]));
  const cache = new Map<UnitId, boolean>();
  const visit = (unitId: UnitId, visiting = new Set<UnitId>()): boolean => {
    const cached = cache.get(unitId);
    if (cached !== undefined) return cached;
    if (visiting.has(unitId)) return false;
    const unit = byId.get(unitId);
    if (!unit) return false;
    const next = new Set(visiting).add(unitId);
    const parentVisible = unit.parentId ? visit(unit.parentId, next) : true;
    const ownVisible =
      hasPermission(context.access, "unit.read", { unitId }) &&
      policyAllows(policies, "unit", unit.id, context, { unitId }, true);
    const result = parentVisible && ownVisible;
    cache.set(unitId, result);
    return result;
  };
  return new Set(view.structure.units.filter((unit) => visit(unit.id)).map((unit) => unit.id));
};

const filterEmployee = (
  employee: OrganizationDocument["employees"][number],
  visibleTagIds: Set<string>,
  visibleCustomFieldIds: Set<string>,
  policies: Map<string, StoredResourcePolicy>,
  context: ProjectionContext,
): AuthorizedEmployee => {
  const builtInVisible = (field: string) =>
    policyAllowsForEmployee(
      policies,
      "employeeField",
      `builtin:${field}`,
      context,
      employee.id,
      true,
    );
  const value: Record<string, unknown> = {
    createdAt: employee.createdAt,
    customFieldValues: Object.fromEntries(
      Object.entries(employee.customFieldValues).filter(
        ([fieldId]) =>
          visibleCustomFieldIds.has(fieldId) &&
          policyAllowsForEmployee(policies, "employeeField", fieldId, context, employee.id, false),
      ),
    ),
    id: employee.id,
    updatedAt: employee.updatedAt,
  };
  if (builtInVisible("tags")) {
    const visibleTags = employee.tags.filter(
      (tag) =>
        visibleTagIds.has(tag.tagId) &&
        policyAllowsForEmployee(policies, "tag", tag.tagId, context, employee.id, true),
    );
    if (employee.tags.length === 0 || visibleTags.length > 0) value.tags = visibleTags;
  }
  for (const field of BUILT_IN_EMPLOYEE_FIELDS) {
    if (builtInVisible(field)) {
      value[field] = employee[field];
    }
  }
  return value as AuthorizedEmployee;
};

const filterView = (
  view: OrgToolsViewDocument,
  visibleEmployeeIds: Set<string>,
  visibleCustomFieldIds: Set<string>,
  visibleTagIds: Set<string>,
  policies: Map<string, StoredResourcePolicy>,
  context: ProjectionContext,
): OrgToolsViewDocument | null => {
  const viewFallback = view.kind === "system";
  if (!policyAllows(policies, "view", view.id, context, undefined, viewFallback)) return null;
  if (view.kind === "system" && !hasPermission(context.access, "editor.system.read")) return null;
  if (view.kind === "custom" && !hasPermission(context.access, "view.read")) return null;
  const unitIds = visibleUnits(view, policies, context);
  const copy = structuredClone(view);
  const settings = copy.structure.settings;
  if (settings.excludedEmployeeTagIds) {
    settings.excludedEmployeeTagIds = settings.excludedEmployeeTagIds.filter((id) =>
      visibleTagIds.has(id),
    );
    if (!settings.excludedEmployeeTagIds.length) delete settings.excludedEmployeeTagIds;
  }
  copy.structure.units = copy.structure.units
    .filter((unit) => unitIds.has(unit.id))
    .map((unit) => ({
      ...unit,
      bossEmployeeId:
        unit.bossEmployeeId && visibleEmployeeIds.has(unit.bossEmployeeId)
          ? unit.bossEmployeeId
          : null,
      employeeIds: unit.employeeIds.filter((id) => visibleEmployeeIds.has(id)),
      employeePositions: unit.employeePositions.filter((entry) =>
        visibleEmployeeIds.has(entry.employeeId),
      ),
      liveFilter: unit.liveFilter
        ? {
            ...unit.liveFilter,
            customFields: unit.liveFilter.customFields.filter(
              (filter) =>
                visibleCustomFieldIds.has(filter.fieldId) &&
                policyAllows(
                  policies,
                  "employeeField",
                  filter.fieldId,
                  context,
                  { unitId: unit.id },
                  false,
                ),
            ),
            selectedTags: unit.liveFilter.selectedTags.filter(
              (id) =>
                visibleTagIds.has(id) &&
                policyAllows(policies, "tag", id, context, { unitId: unit.id }, true),
            ),
            selectedUnitIds: unit.liveFilter.selectedUnitIds.filter((id) => unitIds.has(id)),
          }
        : null,
      parentId: unit.parentId && unitIds.has(unit.parentId) ? unit.parentId : null,
      staffingSlots: unit.staffingSlots
        .filter((slot) =>
          policyAllows(policies, "staffingSlot", slot.id, context, { unitId: unit.id }, true),
        )
        .map((slot) => ({
          ...slot,
          tags: slot.tags.filter(
            (tag) =>
              visibleTagIds.has(tag.tagId) &&
              policyAllows(policies, "tag", tag.tagId, context, { unitId: unit.id }, true),
          ),
        })),
    }));
  const visibleSlotIds = new Set(
    copy.structure.units.flatMap((unit) => unit.staffingSlots.map((slot) => slot.id)),
  );
  const sourceElements = copy.structure.canvasElements;
  let visibleElementIds = new Set(sourceElements.map((element) => element.id));
  const ownerVisible = (owner: OrgEditorAnchorOwner) => {
    if (owner.type === "unit") return unitIds.has(owner.unitId);
    if (owner.type === "employee") {
      return unitIds.has(owner.unitId) && visibleEmployeeIds.has(owner.employeeId);
    }
    if (owner.type === "staffingSlot") {
      return unitIds.has(owner.unitId) && visibleSlotIds.has(owner.staffingSlotId);
    }
    return visibleElementIds.has(owner.elementId);
  };
  let filteredElements = sourceElements;
  let changedElements = true;
  while (changedElements) {
    filteredElements = filteredElements.filter((element) => {
      const targets =
        element.type === "arrow"
          ? [element.start.attachment?.target, element.end.attachment?.target]
          : [element.attachment?.target];
      return targets.every((target) => !target || ownerVisible(target.owner));
    });
    const nextIds = new Set(filteredElements.map((element) => element.id));
    changedElements = nextIds.size !== visibleElementIds.size;
    visibleElementIds = nextIds;
  }
  copy.structure.canvasElements = filteredElements;
  return copy;
};

export function unitAllowsEdit(
  policies: ResourcePolicyMap,
  context: ProjectionContext,
  units: ReadonlyMap<string, { id: string; parentId: string | null }>,
  unitId: string,
  slotId?: string,
) {
  const slot = slotId ? policies.get(policyKey("staffingSlot", slotId)) : undefined;
  if (slot && !audienceAllows(slot.write, context, { unitId })) return false;
  let configured = !!slot;
  const visited = new Set<string>();
  let unit = units.get(unitId);
  while (unit) {
    if (visited.has(unit.id)) return false;
    visited.add(unit.id);
    const policy = policies.get(policyKey("unit", unit.id));
    if (policy) {
      if (!audienceAllows(policy.write, context, { unitId: unit.id })) return false;
      configured = true;
    }
    if (!unit.parentId) return configured;
    unit = units.get(unit.parentId);
  }
  return false;
}

export function tagAllowsEdit(
  policies: ResourcePolicyMap,
  context: ProjectionContext,
  employeeId: string,
  tagId: string,
) {
  const field = policies.get(policyKey("employeeField", "builtin:tags"));
  const tag = policies.get(policyKey("tag", tagId));
  return (
    (!field || audienceAllows(field.read, context, { employeeId })) &&
    (tag
      ? audienceAllows(tag.write, context, { employeeId })
      : !!field && audienceAllows(field.write, context, { employeeId }))
  );
}

function writableResources(
  context: ProjectionContext,
  policies: ResourcePolicyMap,
  projection: AuthorizedOrganizationProjection,
): WritableResources {
  const writable: WritableResources = { fields: {}, tags: {}, units: [], slots: [], views: [] };
  const editableFields = projection.employeeFieldDefinitions.filter(
    (field) => field.kind !== "template",
  );
  const fieldRules = [...policies.values()].filter(
    (p) =>
      p.resourceKind === "employeeField" &&
      (p.write.subjects.length || p.write.userIds.includes(context.account.id)) &&
      (p.resourceId.startsWith("builtin:") || editableFields.some((f) => f.id === p.resourceId)),
  );
  const tagRules = projection.tags.filter(
    (t) =>
      policies.has(policyKey("tag", t.id)) ||
      policies.has(policyKey("employeeField", "builtin:tags")),
  );
  for (const employee of projection.employees) {
    const employeeId = employee.id;
    const fields = fieldRules
      .filter(
        (p) =>
          audienceAllows(p.write, context, { employeeId }) &&
          (!p.resourceId.startsWith("builtin:") || Object.hasOwn(employee, p.resourceId.slice(8))),
      )
      .map((p) => p.resourceId);
    if (fields.length) writable.fields[employeeId] = fields;
    const tags = tagRules
      .filter((t) => tagAllowsEdit(policies, context, employeeId, t.id))
      .map((t) => t.id);
    if (tags.length) writable.tags[employeeId] = tags;
  }
  for (const view of projection.views) {
    if (resourcePolicyAllowsWrite(policies, "view", view.id, context, undefined, false))
      writable.views.push(view.id);
    const units = new Map(view.structure.units.map((u) => [u.id, u]));
    for (const unit of units.values()) {
      if (unitAllowsEdit(policies, context, units, unit.id)) writable.units.push(unit.id);
      for (const slot of unit.staffingSlots)
        if (unitAllowsEdit(policies, context, units, unit.id, slot.id))
          writable.slots.push(slot.id);
    }
  }
  return writable;
}

export class AuthorizedProjectionService {
  constructor(private readonly pool: Pool | PoolClient = getDatabasePool()) {}

  async readPolicies(): Promise<ResourcePolicyMap> {
    const policyRows = await this.pool.query<PolicyRow>(
      `SELECT resource_kind, resource_id, read_audience, write_audience, hide_employees_when_unread
       FROM resource_policies`,
    );
    return parsePolicies(policyRows.rows);
  }

  async current(subject: ProjectionSubject, repository: ProjectionReader) {
    const version = await repository.version();
    const cached = projectionCache.get(
      projectionKey(subject, { ...version, organizationRevision: version.revision }),
    );
    if (cached)
      return {
        ...cached,
        organizationRevision: version.revision,
        securityRevision: version.securityRevision,
      };
    // A concurrent write may have advanced the generation since the metadata read.
    const { organization, revision, securityRevision, cacheEpoch } = await repository.read();
    const result = await this.build({
      account: subject.account,
      role: subject.role,
      organization,
      organizationRevision: revision,
      securityRevision,
      cacheEpoch,
    });
    return { ...result, organizationRevision: revision, securityRevision };
  }

  async build(input: {
    cacheEpoch?: string | undefined;
    account: Account;
    organization: OrganizationDocument;
    organizationRevision?: number;
    role: Role;
    securityRevision?: number;
  }): Promise<ProjectionResult> {
    const cacheKey = projectionKey(input, input);
    const cached = projectionCache.get(cacheKey);
    if (cached) return cached;
    const linkedAccounts = await this.pool.query<{ employee_id: string }>(
      "SELECT employee_id::text FROM accounts WHERE employee_id IS NOT NULL",
    );
    const linkedEmployeeIds = new Set(linkedAccounts.rows.map((row) => row.employee_id));
    const policies = await this.readPolicies();
    const access = buildEffectiveAccess({
      directGrants: input.account.directGrants,
      employeeId: input.account.employeeId,
      organization: input.organization,
      role: input.role,
    });
    const context = projectionContext(input.organization, input.account, access, input.role);
    const memberships = membershipIndex(input.organization);
    const systemView = input.organization.views.find((view) => view.kind === "system");
    const visibleSystemUnitIds = systemView
      ? visibleUnits(systemView, policies, context)
      : new Set<UnitId>();
    const visibleMemberships = (employeeId: string): UnitId[] =>
      (memberships.get(employeeId) ?? []).filter((unitId) => visibleSystemUnitIds.has(unitId));
    const preliminaryEmployees = input.organization.employees.filter((employee) => {
      if (employee.id === input.account.employeeId) return true;
      const allMemberships = memberships.get(employee.id) ?? [];
      const readableMemberships = visibleMemberships(employee.id);
      if (allMemberships.length > 0 && readableMemberships.length === 0) return false;
      return employeePermissionAllows(context, employee.id, readableMemberships);
    });
    const visibleEmployees = preliminaryEmployees.filter((employee) => {
      if (employee.id === input.account.employeeId) return true;
      return !employee.tags.some((tag) => {
        const policy = policies.get(policyKey("tag", tag.tagId));
        return (
          policy?.hideEmployeesWhenUnread === true &&
          !policyAllowsForEmployee(policies, "tag", tag.tagId, context, employee.id, true)
        );
      });
    });
    const visibleTagIds = new Set(
      input.organization.tags
        .filter(
          (tag) =>
            policyAllows(policies, "tag", tag.id, context, undefined, true) ||
            visibleEmployees.some((employee) =>
              policyAllowsForEmployee(policies, "tag", tag.id, context, employee.id, true),
            ),
        )
        .map((tag) => tag.id),
    );
    const visibleCustomFieldIds = new Set(
      input.organization.employeeFieldDefinitions
        .filter(
          (field) =>
            policyAllows(policies, "employeeField", field.id, context, undefined, false) ||
            visibleEmployees.some((employee) =>
              policyAllowsForEmployee(
                policies,
                "employeeField",
                field.id,
                context,
                employee.id,
                false,
              ),
            ),
        )
        .map((field) => field.id),
    );
    const visibleEmployeeIds = new Set(visibleEmployees.map((employee) => employee.id));
    const templateFieldIds = new Set(
      input.organization.employeeFieldDefinitions
        .filter((field) => field.kind === "template" && visibleCustomFieldIds.has(field.id))
        .map((field) => field.id),
    );
    const tagById = new Map(input.organization.tags.map((tag) => [tag.id, tag]));
    const resolvedTemplates = (employee: OrganizationDocument["employees"][number]) => {
      if (templateFieldIds.size === 0) return undefined;
      const unitIds = memberships.get(employee.id) ?? [];
      const evaluationEmployee: Employee = {
        ...employee,
        fullName: `${employee.firstName} ${employee.lastName}`.trim(),
        tagPriority: null,
        tags: employee.tags.flatMap((assignment) => {
          const definition = tagById.get(assignment.tagId);
          return definition ? [{ ...definition, date: assignment.date }] : [];
        }),
        unitIds,
        unitPositions: [],
      };
      const values = evaluateCustomEmployeeFields(
        evaluationEmployee,
        input.organization.employeeFieldDefinitions,
      );
      return Object.fromEntries(
        [...templateFieldIds].flatMap((fieldId) => {
          if (
            !policyAllowsForEmployee(
              policies,
              "employeeField",
              fieldId,
              context,
              employee.id,
              false,
            )
          )
            return [];
          const value = values.get(fieldId);
          return typeof value === "string" ? [[fieldId, value]] : [];
        }),
      );
    };
    const views = input.organization.views
      .map((view) =>
        filterView(
          view,
          visibleEmployeeIds,
          visibleCustomFieldIds,
          visibleTagIds,
          policies,
          context,
        ),
      )
      .filter((view): view is OrgToolsViewDocument => view !== null);
    const readableUnitIds = new Set(
      views.find((view) => view.kind === "system")?.structure.units.map((unit) => unit.id),
    );
    const result: ProjectionResult = {
      access: {
        ...access,
        managedDirectUnitIds: access.managedDirectUnitIds.filter((id) => readableUnitIds.has(id)),
        managedSubtreeUnitIds: access.managedSubtreeUnitIds.filter((id) => readableUnitIds.has(id)),
      },
      projection: {
        employeeDisplayFormats: input.organization.employeeDisplayFormats,
        employeeDisplayLineGaps: input.organization.employeeDisplayLineGaps,
        employeeFieldDefinitions: input.organization.employeeFieldDefinitions
          .filter((field) => visibleCustomFieldIds.has(field.id))
          .map((field) => {
            if (field.kind !== "template" || access.isSuperAdmin) return field;
            const mayEditDefinition =
              hasPermission(access, "employee.model.update") &&
              resourcePolicyAllowsWrite(
                policies,
                "employeeField",
                field.id,
                context,
                undefined,
                false,
              );
            return mayEditDefinition ? field : { ...field, template: "" };
          }),
        employees: visibleEmployees.map((employee) => {
          const projected = filterEmployee(
            employee,
            visibleTagIds,
            visibleCustomFieldIds,
            policies,
            context,
          );
          if (!access.isSuperAdmin && linkedEmployeeIds.has(employee.id)) delete projected.email;
          if (!access.isSuperAdmin) {
            const templateValues = resolvedTemplates(employee);
            if (templateValues && Object.keys(templateValues).length)
              projected.resolvedTemplateValues = templateValues;
          }
          return projected;
        }),
        tags: input.organization.tags.filter((tag) => visibleTagIds.has(tag.id)),
        views,
      },
    };
    if (!access.isSuperAdmin)
      result.access.writable = writableResources(context, policies, result.projection);
    return cacheKey ? projectionCache.put(cacheKey, result) : result;
  }
}

export const clearAuthorizedProjectionCacheForTests = (): void => projectionCache.clear();
export const authorizedProjectionCacheSizeForTests = (): number => projectionCache.size;
