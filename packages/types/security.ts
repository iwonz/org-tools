import type { CustomEmployeeFieldDefinition, EmployeeTagDefinition } from "./employee.js";
import type {
  AccountId,
  AuditEventId,
  EmployeeFieldId,
  EmployeeId,
  RoleId,
  SessionId,
  TagId,
  UnitId,
  ViewId,
} from "./ids.js";
import type {
  AppLocale,
  OrgToolsState,
  OrgToolsUiState,
  OrgToolsViewDocument,
  UiActiveTab,
} from "./org-tools-state.js";
import type { OrganizationEmployee } from "./organization.js";

export type OrganizationDocument = OrgToolsState["organization"];
export type AccountUiState = OrgToolsUiState;

export const PERMISSIONS = [
  "employee.read",
  "employee.create",
  "employee.update",
  "employee.delete",
  "employee.assignments.update",
  "employee.model.update",
  "tag.create",
  "tag.update",
  "tag.delete",
  "tag.assign",
  "unit.read",
  "unit.create",
  "unit.update",
  "unit.delete",
  "unit.reparent",
  "unit.boss.assign",
  "editor.system.read",
  "editor.system.layout.update",
  "view.read",
  "view.create",
  "view.update",
  "view.delete",
  "staffingSlot.create",
  "staffingSlot.update",
  "staffingSlot.delete",
  "calendar.read",
  "dataDownload.create",
  "editorImageExport.create",
  "editorImageExport.exportAs",
  "backup.create",
  "backup.restore",
] as const;

export type Permission = (typeof PERMISSIONS)[number];
export type PermissionScope = "self" | "managedDirect" | "managedSubtree" | "all";

export const SUPER_ADMIN_ONLY_PERMISSIONS = [
  "backup.create",
  "backup.restore",
  "editorImageExport.exportAs",
] as const satisfies readonly Permission[];

export const ASSIGNABLE_PERMISSIONS = PERMISSIONS.filter(
  (permission) =>
    !SUPER_ADMIN_ONLY_PERMISSIONS.includes(
      permission as (typeof SUPER_ADMIN_ONLY_PERMISSIONS)[number],
    ),
);

export const PERMISSION_SCOPES = Object.fromEntries(
  PERMISSIONS.map((permission) => {
    const globalOnly = [
      "employee.create",
      "employee.delete",
      "employee.model.update",
      "tag.create",
      "tag.update",
      "tag.delete",
      "editor.system.read",
      "view.read",
      "view.create",
      "view.update",
      "view.delete",
      "calendar.read",
      "dataDownload.create",
      "editorImageExport.create",
      "editorImageExport.exportAs",
      "backup.create",
      "backup.restore",
    ].includes(permission);
    const unitOnly = [
      "unit.create",
      "unit.update",
      "unit.delete",
      "unit.reparent",
      "unit.boss.assign",
      "staffingSlot.create",
      "staffingSlot.update",
      "staffingSlot.delete",
    ].includes(permission);
    return [
      permission,
      globalOnly
        ? (["all"] as const)
        : unitOnly
          ? (["managedDirect", "managedSubtree", "all"] as const)
          : (["self", "managedDirect", "managedSubtree", "all"] as const),
    ];
  }),
) as unknown as Record<Permission, readonly PermissionScope[]>;

export type PermissionGrant = {
  permission: Permission;
  scope: PermissionScope;
};

export type AccessSubject = "self" | "manager" | "colleague" | "member" | "everyone";

export const RESOURCE_SUBJECTS: Record<ResourcePolicyKind, readonly AccessSubject[]> = {
  employeeField: ["self", "manager", "colleague"],
  tag: ["self", "manager", "colleague"],
  unit: ["member", "manager", "colleague"],
  staffingSlot: ["member", "manager", "colleague"],
  view: ["everyone"],
};

export type AccessAudience = {
  subjects: AccessSubject[];
  userIds: AccountId[];
};

export const defaultAudience = (kind: ResourcePolicyKind, open = false): AccessAudience => ({
  subjects: open ? [...RESOURCE_SUBJECTS[kind]] : [],
  userIds: [],
});

export const audienceIsWithin = (child: AccessAudience, parent: AccessAudience): boolean =>
  child.subjects.every((subject) => parent.subjects.includes(subject)) &&
  (parent.subjects.includes("everyone") ||
    parent.subjects.length === 3 ||
    child.userIds.every((id) => parent.userIds.includes(id)));

export type ResourceAccessPolicy = {
  read: AccessAudience;
  write: AccessAudience;
};

export type ResourcePolicyKind = "employeeField" | "tag" | "unit" | "staffingSlot" | "view";

export type StoredResourcePolicy = ResourceAccessPolicy & {
  hideEmployeesWhenUnread: boolean;
  resourceId: string;
  resourceKind: ResourcePolicyKind;
};

export type AccountStatus = "active" | "disabled";
export type SystemRoleKey = "superAdmin" | "employee";

export type Role = {
  grants: PermissionGrant[];
  id: RoleId;
  name: string;
  systemKey: SystemRoleKey | null;
};

export const PROVIDER_PRESETS = [
  "authentik",
  "authelia",
  "logto",
  "keycloak",
  "auth0",
  "custom",
] as const;
export type ProviderPreset = (typeof PROVIDER_PRESETS)[number];
export type ProviderLabel = { id: string; name: string; preset: ProviderPreset };
export type SignInMethod = ProviderLabel & {
  connected: boolean;
  enabled: boolean;
};

export type SignInOptions = {
  manual: boolean;
  approval: boolean;
  providers: ProviderLabel[];
};

export type ProviderSettings = {
  preset: ProviderPreset;
  name: string;
  issuer: string;
  client_id: string;
  scopes: string;
};

export type EnrollmentSettings = {
  manual: boolean;
  approval: boolean;
  providers: (ProviderSettings & {
    id: string;
    enabled: boolean;
    hasSecret: boolean;
    redirect: string;
  })[];
  requests: {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    provider_id: string | null;
    created_at: string;
  }[];
};

export type Account = {
  createdAt: string;
  directGrants: PermissionGrant[];
  email: string;
  employeeId: EmployeeId | null;
  id: AccountId;
  mustChangePassword: boolean;
  roleId: RoleId;
  status: AccountStatus;
  updatedAt: string;
};

export type AccountSummary = Omit<Account, "directGrants"> & {
  hasPassword?: boolean;
  directGrants: PermissionGrant[];
  effectiveGrants: PermissionGrant[];
  roleName: string;
  roleSystemKey: SystemRoleKey | null;
};

export type SessionSummary = {
  absoluteExpiresAt: string;
  accountId: AccountId;
  createdAt: string;
  id: SessionId;
  idleExpiresAt: string;
  lastSeenAt: string;
};

export type AuditEvent = {
  action: string;
  actorAccountId: AccountId | null;
  correlationId: string;
  createdAt: string;
  id: AuditEventId;
  result: "allowed" | "denied" | "failed" | "succeeded";
  targetIds: string[];
};

export type AuditPage = { events: AuditEvent[]; next: AuditEventId | null };

export type AuthorizedEmployee = Pick<OrganizationEmployee, "createdAt" | "id" | "updatedAt"> &
  Partial<Omit<OrganizationEmployee, "createdAt" | "id" | "updatedAt">> & {
    resolvedTemplateValues?: Partial<Record<EmployeeFieldId, string>>;
  };

export type AuthorizedOrganizationProjection = {
  employeeDisplayFormats: OrganizationDocument["employeeDisplayFormats"];
  employeeDisplayLineGaps: OrganizationDocument["employeeDisplayLineGaps"];
  employeeFieldDefinitions: CustomEmployeeFieldDefinition[];
  employees: AuthorizedEmployee[];
  tags: EmployeeTagDefinition[];
  views: OrgToolsViewDocument[];
};

export type EditorImageExportSubjectSummary = {
  accountId: AccountId;
  displayName: string;
  email: string;
  roleName: string;
};

export type EditorImageExportSubjectsResponse = {
  subjects: EditorImageExportSubjectSummary[];
};

export type EditorImageExportProjectionRequest = {
  accountId: AccountId;
  rootUnitId?: UnitId;
  viewId: ViewId;
};

export type EditorImageExportProjectionResponse = {
  available: boolean;
  organizationRevision: number;
  projection: AuthorizedOrganizationProjection;
  securityRevision: number;
  subject: EditorImageExportSubjectSummary;
};

export type WritableResources = {
  fields: Record<string, string[]>;
  tags: Record<string, string[]>;
  units: string[];
  slots: string[];
  views: string[];
};

export type EffectiveAccess = {
  writable?: WritableResources;
  grants: PermissionGrant[];
  isSuperAdmin: boolean;
  managedDirectUnitIds: UnitId[];
  managedSubtreeUnitIds: UnitId[];
};

export type SessionBootstrap = {
  access: EffectiveAccess;
  account: AccountSummary;
  csrfToken: string;
  organizationRevision: number;
  projection: AuthorizedOrganizationProjection;
  securityRevision: number;
  ui: AccountUiState;
};

export type BootstrapStatus =
  | { kind: "login"; locale: AppLocale }
  | { kind: "setup"; locale: AppLocale };

const has = (access: EffectiveAccess, permission: Permission): boolean =>
  access.isSuperAdmin || access.grants.some((grant) => grant.permission === permission);

export const allowedTabs = (access: EffectiveAccess): UiActiveTab[] => {
  const tabs: UiActiveTab[] = [];
  if (has(access, "employee.read")) tabs.push("employees");
  if (has(access, "unit.read")) tabs.push("units");
  if (has(access, "editor.system.read") || has(access, "view.read")) tabs.push("orgEditor");
  if (has(access, "calendar.read")) tabs.push("calendar");
  if (has(access, "dataDownload.create")) tabs.push("export");
  if (access.isSuperAdmin) tabs.push("administration");
  return tabs;
};

export type EmployeeImportCommand = {
  type: "employee.import";
  expectedOrganizationRevision: number;
  expectedSecurityRevision: number;
  rules:
    | { phone: boolean; username: boolean; updateExisting: boolean }
    | { groups: string[][]; updateExisting: boolean };
  rows: Record<string, unknown>[];
};

export type OrganizationCommand<Document = OrganizationDocument> = {
  expectedOrganizationHash?: string;
  expectedOrganizationRevision: number;
  expectedSecurityRevision: number;
  organization: Document;
  retainedAvatarIds?: EmployeeId[];
  type: "organization.patch" | "organization.replace";
};

export type EditCollection = "employees" | "tags" | "employeeFieldDefinitions" | "views";

export type RecordEdit<Row = OrganizationDocument[EditCollection][number]> = {
  collection: EditCollection;
  index: number;
  row: Row;
  retainAvatar?: true;
};

export type UnitMove = {
  viewIndex: number;
  viewId: ViewId;
  unitIndex: number;
  unitId: UnitId;
  x: number;
  y: number;
  updatedAt: string;
  viewUpdatedAt: string;
};

type ViewStructure = OrgToolsViewDocument["structure"];
export type ViewChange<
  Canvas = ViewStructure["canvasElements"][number],
  Unit = ViewStructure["units"][number],
  Settings = ViewStructure["settings"],
> = {
  viewId: ViewId;
  viewIndex: number;
  updatedAt: string;
} & (
  | { kind: "canvas.update"; index: number; row: Canvas }
  | { kind: "canvas.delete"; index: number; id: string }
  | { kind: "unit.update"; index: number; row: Unit }
  | { kind: "view.settings"; settings: Settings }
);
export type IncomingViewChange = ViewChange<{ id: string }, { id: string }, unknown>;

export type TargetedCommand<
  Row = OrganizationDocument[EditCollection][number],
  Change = ViewChange,
> = Pick<OrganizationCommand, "expectedOrganizationRevision" | "expectedSecurityRevision"> &
  (
    | { type: "organization.edit"; edit: RecordEdit<Row> }
    | { type: "organization.move"; move: UnitMove }
    | { type: "organization.view"; change: Change }
  );

export type TargetedResult = Pick<SessionBootstrap, "organizationRevision" | "securityRevision"> &
  (
    | { move: UnitMove }
    | { change: ViewChange }
    | {
        access: EffectiveAccess;
        edit: RecordEdit<AuthorizedOrganizationProjection[EditCollection][number]>;
      }
  );

export type UiReadResult = Pick<
  SessionBootstrap,
  "ui" | "organizationRevision" | "securityRevision"
> & { accountId: AccountId };

export type UiWriteResult = { eventId: string; ui: AccountUiState };
export type OutputCommand = { type: "image.request" | "download.request" };
export type OutputResult = { allowed: true };
export type CommandResult = Pick<
  SessionBootstrap,
  "access" | "organizationRevision" | "projection" | "securityRevision"
> & { retainedAvatarIds?: EmployeeId[] };

export type AccessPolicyReferences = {
  employeeFieldIds: EmployeeFieldId[];
  staffingSlotIds: string[];
  tagIds: TagId[];
  unitIds: UnitId[];
  viewIds: ViewId[];
};
