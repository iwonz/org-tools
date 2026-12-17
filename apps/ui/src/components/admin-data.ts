import type {
  AccessAudience,
  EnrollmentSettings,
  PermissionGrant,
  ResourcePolicyKind,
} from "@org-tools/types";
import type { UiTextKey } from "@/i18n/use-ui-text";

export type AdminAccount = {
  hasPassword: boolean;
  direct_grants: PermissionGrant[];
  email: string;
  employee_id: string | null;
  id: string;
  must_change_password: boolean;
  role_id: string;
  status: "active" | "disabled";
};

export type AdminRole = {
  account_count: number;
  grants: PermissionGrant[];
  id: string;
  name: string;
  system_key: "employee" | "manager" | "superAdmin" | null;
};

export type AdminPolicy = {
  hide_employees_when_unread: boolean;
  read_audience: AccessAudience;
  resource_id: string;
  resource_kind: ResourcePolicyKind;
  write_audience: AccessAudience;
};

export type AdminResource = {
  defaultAudience: "authenticated" | "closed";
  id: string;
  kind: ResourcePolicyKind;
  viewId?: string;
  parentId?: string | null;
  label: string;
};

export type AdminData = {
  enrollment: EnrollmentSettings;
  accounts: AdminAccount[];
  employees: Array<{ id: string; label: string; normalized_email: string | null }>;
  policies: AdminPolicy[];
  resources: AdminResource[];
  roles: AdminRole[];
};

const fields = new Map<string, UiTextKey>([
  ["avatarBase64Url", "Avatar"],
  ["birthday", "Birthday"],
  ["email", "Email"],
  ["firstName", "First name"],
  ["gender", "Gender"],
  ["lastName", "Last name"],
  ["phone", "Phone"],
  ["profileUrl", "Profile URL"],
  ["tags", "Tags"],
  ["username", "Username"],
]);
export function resourceLabel(r: AdminResource, t: (key: UiTextKey) => string) {
  if (r.kind === "view" && r.defaultAudience === "authenticated") return t("System View");
  const field =
    r.kind === "employeeField" && r.id.startsWith("builtin:") ? fields.get(r.label) : undefined;
  return field ? t(field) : r.label || t("Staffing slot");
}
