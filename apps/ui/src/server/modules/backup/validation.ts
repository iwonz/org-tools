import type {
  AccountUiState,
  OrganizationDocument,
  PermissionGrant,
  ResourcePolicyKind,
} from "@org-tools/types";
import { audienceIsWithin } from "@org-tools/types/security";
import type { PoolClient } from "pg";
import { parseOrganizationDocument, parseOrgToolsUiState } from "@/lib/org-file";
import { isPlausibleAccountEmail, normalizeAccountEmail } from "@/server/auth-crypto";
import { parseAccessAudience } from "@/server/authorized-projection";
import { registrationEmail } from "@/server/enrollment";
import {
  EMPLOYEE_ROLE_ID,
  isValidPermissionGrant,
  SUPER_ADMIN_ROLE_ID,
} from "@/server/permissions";
import { boundedText, identifier, parseProviderSettings } from "@/server/provider-settings";
import { auditPages } from "./stream";

const MAX_AUDIT_EVENTS = 1_000_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ARGON2_VALUE_PATTERN = /^[A-Za-z0-9+/]+$/u;

const isCurrentPasswordHash = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  const parts = value.split("$");
  if (
    parts.length !== 6 ||
    parts[0] !== "" ||
    parts[1] !== "argon2id" ||
    parts[2] !== "v=19" ||
    !parts[4] ||
    !ARGON2_VALUE_PATTERN.test(parts[4]) ||
    !parts[5] ||
    !ARGON2_VALUE_PATTERN.test(parts[5])
  ) {
    return false;
  }
  const entries = (parts[3] ?? "").split(",");
  if (entries.length !== 3) return false;
  const parameters = new Map<string, number>();
  for (const entry of entries) {
    const match = /^([mtp])=(\d+)$/u.exec(entry);
    if (!match?.[1] || !match[2] || parameters.has(match[1])) return false;
    parameters.set(match[1], Number(match[2]));
  }
  return (
    parameters.size === 3 &&
    parameters.get("m") === 65_536 &&
    parameters.get("t") === 3 &&
    parameters.get("p") === 1
  );
};

export type BackupPayload = {
  accountGrants: unknown[];
  accounts: unknown[];
  auditEvents: unknown[];
  employeeIdentities: unknown[];
  providers: unknown[];
  accountIdentities: unknown[];
  registrationPolicy: unknown[];
  registrations: unknown[];
  organization: {
    bootstrapUi: unknown;
    createdAt: unknown;
    document: unknown;
    revision: unknown;
    securityRevision: unknown;
    updatedAt: unknown;
  };
  resourcePolicies: unknown[];
  roleGrants: unknown[];
  roles: unknown[];
  schemaVersion: number;
  uiStates: unknown[];
};

export const asRecord = (value: unknown): Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("invalid_backup");
  }
  return value as Record<string, unknown>;
};

const exactKeys = (value: Record<string, unknown>, keys: readonly string[]): void => {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw new Error("invalid_backup");
  }
};

const asRows = (
  value: unknown,
  keys: readonly string[],
  maximum = 1_000_000,
): Record<string, unknown>[] => {
  if (!Array.isArray(value) || value.length > maximum) throw new Error("invalid_backup");
  return value.map((candidate) => {
    const row = asRecord(candidate);
    exactKeys(row, keys);
    return row;
  });
};

const asUuid = (value: unknown): string => {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) throw new Error("invalid_backup");
  return value;
};

const assertUnique = (values: readonly string[]): void => {
  if (new Set(values).size !== values.length) throw new Error("invalid_backup");
};

const validRevision = (value: unknown): boolean => {
  const parsed = typeof value === "string" && /^\d+$/u.test(value) ? Number(value) : value;
  return typeof parsed === "number" && Number.isSafeInteger(parsed) && parsed >= 1;
};

const validateEnrollment = (payload: BackupPayload, accounts: Record<string, unknown>[]) => {
  try {
    const policies = asRows(payload.registrationPolicy, ["approval", "manual"], 1);
    if (typeof policies[0]?.approval !== "boolean" || typeof policies[0].manual !== "boolean")
      throw new SyntaxError();
    const providerIds = new Set<string>();
    const issuers = new Set<string>();
    for (const { id, ...settings } of asRows(
      payload.providers,
      ["id", "preset", "issuer", "name", "client_id", "scopes"],
      256,
    )) {
      const parsed = parseProviderSettings(settings);
      if (providerIds.has(identifier(id)) || issuers.has(parsed.issuer)) throw new SyntaxError();
      providerIds.add(identifier(id));
      issuers.add(parsed.issuer);
    }
    const registrations = asRows(
      payload.registrations,
      [
        "id",
        "email",
        "first_name",
        "last_name",
        "provider_id",
        "subject",
        "password_hash",
        "created_at",
      ],
      100000,
    );
    assertUnique(registrations.map((row) => identifier(row.id)));
    assertUnique(registrations.map((row) => registrationEmail(row.email)));
    for (const row of registrations) {
      if (
        registrationEmail(row.email) !== row.email ||
        typeof row.created_at !== "string" ||
        !Number.isFinite(Date.parse(row.created_at))
      )
        throw new SyntaxError();
      boundedText(row.first_name, 120, true);
      boundedText(row.last_name, 120, true);
    }
    const subjects: string[] = [];
    const owners = new Set(accounts.map((row) => identifier(row.id)));
    const linked = new Set<string>();
    for (const row of asRows(
      payload.accountIdentities,
      ["account_id", "provider_id", "subject"],
      1_000_000,
    )) {
      const account = identifier(row.account_id);
      const provider = identifier(row.provider_id);
      const key = `${account}:${provider}`;
      if (!owners.has(account) || !providerIds.has(provider) || linked.has(key))
        throw new SyntaxError();
      linked.add(key);
      subjects.push(`${provider}:${boundedText(row.subject, 255)}`);
    }
    for (const row of accounts) {
      if (row.password_hash !== null && !isCurrentPasswordHash(row.password_hash))
        throw new SyntaxError();
      if (row.sole_provider_id === null) {
        if (row.password_hash === null) throw new SyntaxError();
      } else if (
        row.password_hash !== null ||
        !linked.has(`${identifier(row.id)}:${identifier(row.sole_provider_id)}`)
      )
        throw new SyntaxError();
    }
    for (const row of registrations) {
      if (row.provider_id === null) {
        if (row.subject !== null || !isCurrentPasswordHash(row.password_hash))
          throw new SyntaxError();
      } else {
        if (!providerIds.has(identifier(row.provider_id)) || row.password_hash !== null)
          throw new SyntaxError();
        subjects.push(`${String(row.provider_id)}:${boundedText(row.subject, 255)}`);
      }
    }
    assertUnique(subjects);
  } catch {
    throw new Error("invalid_backup");
  }
};

const validateBackupGraph = (
  payload: BackupPayload,
  organization: OrganizationDocument,
  uiStates: Array<{ account_id: string; ui_json: AccountUiState; updated_at: unknown }>,
): void => {
  const roles = asRows(
    payload.roles,
    ["created_at", "id", "name", "system_key", "updated_at"],
    256,
  );
  const roleIds = roles.map((row) => asUuid(row.id));
  assertUnique(roleIds);
  const systemRoleById = new Map(roles.map((row) => [asUuid(row.id), row.system_key]));
  if (
    roles.length !== 2 ||
    systemRoleById.get(EMPLOYEE_ROLE_ID) !== "employee" ||
    systemRoleById.get(SUPER_ADMIN_ROLE_ID) !== "superAdmin" ||
    roles.some(
      (row) => row.name !== (row.system_key === "employee" ? "Employee" : "Super Administrator"),
    )
  )
    throw new Error("invalid_backup");
  const identityRows = asRows(payload.employeeIdentities, [
    "employee_id",
    "normalized_email",
    "updated_at",
  ]);
  const identityIds = identityRows.map((row) => asUuid(row.employee_id));
  assertUnique(identityIds);
  if (identityRows.length !== organization.employees.length) throw new Error("invalid_backup");
  const employeeById = new Map(organization.employees.map((employee) => [employee.id, employee]));
  const identityById = new Map(identityRows.map((row) => [row.employee_id, row]));
  const normalizedIdentityEmails: string[] = [];
  for (const row of identityRows) {
    const employee = employeeById.get(String(row.employee_id));
    if (!employee) throw new Error("invalid_backup");
    const expected = employee.email ? normalizeAccountEmail(employee.email) : null;
    if (row.normalized_email !== expected) throw new Error("invalid_backup");
    if (typeof row.normalized_email === "string")
      normalizedIdentityEmails.push(row.normalized_email);
  }
  assertUnique(normalizedIdentityEmails);

  const accounts = asRows(
    payload.accounts,
    [
      "created_at",
      "email",
      "employee_id",
      "id",
      "must_change_password",
      "normalized_email",
      "password_hash",
      "sole_provider_id",
      "role_id",
      "status",
      "updated_at",
    ],
    100_000,
  );
  const accountIds = accounts.map((row) => asUuid(row.id));
  assertUnique(accountIds);
  const accountIdSet = new Set(accountIds);
  const normalizedAccountEmails: string[] = [];
  const linkedEmployeeIds: string[] = [];
  let activeSuperAdministrators = 0;
  for (const row of accounts) {
    const roleId = asUuid(row.role_id);
    if (!systemRoleById.has(roleId)) throw new Error("invalid_backup");
    if (
      typeof row.email !== "string" ||
      !isPlausibleAccountEmail(row.email) ||
      normalizeAccountEmail(row.email) !== row.normalized_email
    ) {
      throw new Error("invalid_backup");
    }
    normalizedAccountEmails.push(String(row.normalized_email));
    const employeeId = row.employee_id === null ? null : asUuid(row.employee_id);
    const systemKey = systemRoleById.get(roleId);
    if (systemKey !== "superAdmin" && !employeeId) throw new Error("invalid_backup");
    if (employeeId) {
      linkedEmployeeIds.push(employeeId);
      const identity = identityById.get(employeeId);
      if (!identity || identity.normalized_email !== row.normalized_email) {
        throw new Error("invalid_backup");
      }
    }
    if (
      row.sole_provider_id !== null &&
      (systemKey === "superAdmin" ||
        (row.password_hash === null && row.must_change_password !== false))
    )
      throw new Error("invalid_backup");
    if (typeof row.must_change_password !== "boolean") throw new Error("invalid_backup");
    if (row.status !== "active" && row.status !== "disabled") throw new Error("invalid_backup");
    if (systemKey === "superAdmin" && row.status === "active") activeSuperAdministrators += 1;
  }
  validateEnrollment(payload, accounts);
  assertUnique(normalizedAccountEmails);
  assertUnique(linkedEmployeeIds);
  if (activeSuperAdministrators < 1) throw new Error("missing_super_administrator");

  for (const [rows, ownerKey, ownerIds] of [
    [
      asRows(payload.roleGrants, ["permission", "role_id", "scope"], 100_000),
      "role_id",
      new Set(roleIds),
    ],
    [
      asRows(payload.accountGrants, ["account_id", "permission", "scope"], 100_000),
      "account_id",
      accountIdSet,
    ],
  ] as const) {
    const grantKeys: string[] = [];
    const fixedReads = [
      "employee.read",
      "unit.read",
      "editor.system.read",
      "view.read",
      "calendar.read",
    ];
    if (ownerKey === "role_id" && rows.length !== fixedReads.length)
      throw new Error("invalid_backup");
    for (const row of rows) {
      const ownerId = asUuid(row[ownerKey]);
      if (!ownerIds.has(ownerId)) throw new Error("invalid_backup");
      const grant = { permission: row.permission, scope: row.scope } as PermissionGrant;
      if (!isValidPermissionGrant(grant)) throw new Error("invalid_backup");
      if (
        ownerKey === "role_id" &&
        (ownerId !== EMPLOYEE_ROLE_ID ||
          grant.scope !== "all" ||
          !fixedReads.includes(grant.permission))
      )
        throw new Error("invalid_backup");
      grantKeys.push(`${ownerId}\0${grant.permission}\0${grant.scope}`);
    }
    assertUnique(grantKeys);
  }

  if (uiStates.length !== accounts.length) throw new Error("invalid_backup");
  const uiAccountIds = uiStates.map((row) => asUuid(row.account_id));
  assertUnique(uiAccountIds);
  if (uiAccountIds.some((accountId) => !accountIdSet.has(accountId))) {
    throw new Error("invalid_backup");
  }

  const resourceIds = {
    employeeField: new Set([
      "builtin:avatarBase64Url",
      "builtin:birthday",
      "builtin:email",
      "builtin:firstName",
      "builtin:gender",
      "builtin:lastName",
      "builtin:phone",
      "builtin:profileUrl",
      "builtin:tags",
      "builtin:username",
      ...organization.employeeFieldDefinitions.map((field) => field.id),
    ]),
    staffingSlot: new Set(
      organization.views.flatMap((view) =>
        view.structure.units.flatMap((unit) => unit.staffingSlots.map((slot) => slot.id)),
      ),
    ),
    tag: new Set(organization.tags.map((tag) => tag.id)),
    unit: new Set(
      organization.views.flatMap((view) => view.structure.units.map((unit) => unit.id)),
    ),
    view: new Set(organization.views.map((view) => view.id)),
  } satisfies Record<ResourcePolicyKind, Set<string>>;
  const policies = asRows(
    payload.resourcePolicies,
    [
      "hide_employees_when_unread",
      "read_audience",
      "resource_id",
      "resource_kind",
      "updated_at",
      "write_audience",
    ],
    1_000_000,
  );
  const policyKeys: string[] = [];
  const policyByKey = new Map<
    string,
    {
      read: ReturnType<typeof parseAccessAudience>;
      write: ReturnType<typeof parseAccessAudience>;
    }
  >();
  for (const row of policies) {
    const kind = row.resource_kind as ResourcePolicyKind;
    if (!Object.hasOwn(resourceIds, kind) || typeof row.resource_id !== "string") {
      throw new Error("invalid_backup");
    }
    if (!resourceIds[kind].has(row.resource_id)) throw new Error("invalid_backup");
    if (typeof row.hide_employees_when_unread !== "boolean") throw new Error("invalid_backup");
    const read = parseAccessAudience(row.read_audience, kind);
    const write = parseAccessAudience(row.write_audience, kind);
    for (const audience of [read, write]) {
      if (audience.userIds.some((accountId) => !accountIdSet.has(accountId))) {
        throw new Error("invalid_backup");
      }
    }
    if (!audienceIsWithin(write, read)) throw new Error("invalid_backup");
    policyByKey.set(`${kind}\0${row.resource_id}`, { read, write });
    policyKeys.push(`${kind}\0${row.resource_id}`);
  }
  assertUnique(policyKeys);

  for (const view of organization.views) {
    const units = new Map(view.structure.units.map((unit) => [unit.id, unit]));
    for (const unit of units.values()) {
      for (const resource of [
        { kind: "unit", id: unit.id, parent: unit.parentId },
        ...unit.staffingSlots.map((slot) => ({
          kind: "staffingSlot",
          id: slot.id,
          parent: unit.id,
        })),
      ]) {
        const child = policyByKey.get(resource.kind + "\0" + resource.id);
        if (!child) continue;
        const visited = new Set<string>();
        let id = resource.parent;
        while (id) {
          if (visited.has(id) || !units.has(id)) throw new Error("invalid_backup");
          visited.add(id);
          const parent = policyByKey.get("unit\0" + id);
          if (
            parent &&
            (!audienceIsWithin(child.read, parent.read) ||
              !audienceIsWithin(child.write, parent.write))
          )
            throw new Error("invalid_backup");
          id = units.get(id)?.parentId ?? null;
        }
      }
    }
  }

  validateHistory(payload.auditEvents, accountIdSet);
};

function validateHistory(rows: unknown[], accountIdSet: ReadonlySet<string>) {
  const audits = asRows(
    rows,
    ["action", "actor_account_id", "correlation_id", "created_at", "id", "result", "target_ids"],
    MAX_AUDIT_EVENTS,
  );
  for (const row of audits) {
    asUuid(row.id);
    asUuid(row.correlation_id);
    if (row.actor_account_id !== null && !accountIdSet.has(asUuid(row.actor_account_id))) {
      throw new Error("invalid_backup");
    }
    if (
      typeof row.action !== "string" ||
      !["allowed", "denied", "failed", "succeeded"].includes(String(row.result)) ||
      !Array.isArray(row.target_ids) ||
      row.target_ids.some((target) => typeof target !== "string")
    ) {
      throw new Error("invalid_backup");
    }
  }
}

export const validateBackupPayload = async (
  payload: BackupPayload,
  currentSchemaVersion: number,
): Promise<{
  organization: OrganizationDocument;
  uiStates: Array<{ account_id: string; ui_json: AccountUiState; updated_at: unknown }>;
}> => {
  const input = asRecord(payload);
  exactKeys(input, [
    "accountGrants",
    "accounts",
    "auditEvents",
    "employeeIdentities",
    "providers",
    "accountIdentities",
    "registrationPolicy",
    "registrations",
    "organization",
    "resourcePolicies",
    "roleGrants",
    "roles",
    "schemaVersion",
    "uiStates",
  ]);
  if (payload.schemaVersion !== currentSchemaVersion) throw new Error("schema_mismatch");
  const organizationRow = asRecord(payload.organization);
  exactKeys(organizationRow, [
    "bootstrapUi",
    "createdAt",
    "document",
    "revision",
    "securityRevision",
    "updatedAt",
  ]);
  if (
    !validRevision(organizationRow.revision) ||
    !validRevision(organizationRow.securityRevision)
  ) {
    throw new Error("invalid_backup");
  }
  const organization = parseOrganizationDocument(payload.organization.document);
  const uiStates = asRows(payload.uiStates, ["account_id", "ui_json", "updated_at"], 100_000).map(
    (row) => ({
      account_id: asUuid(row.account_id),
      ui_json: parseOrgToolsUiState(row.ui_json),
      updated_at: row.updated_at,
    }),
  );
  validateBackupGraph(payload, organization, uiStates);
  return { organization, uiStates };
};

export async function* validatedHistory(client: PoolClient, payload: BackupPayload) {
  if (payload.auditEvents.length) throw new Error("invalid_backup");
  const accounts = new Set(payload.accounts.map((row) => asUuid(asRecord(row).id)));
  for await (const rows of auditPages(client, MAX_AUDIT_EVENTS)) {
    validateHistory(rows, accounts);
    yield rows;
  }
}
