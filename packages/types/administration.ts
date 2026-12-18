import type { AccountId, RoleId } from "./ids.js";
import type {
  AccessAudience,
  EnrollmentSettings,
  PermissionGrant,
  ProviderSettings,
  ResourcePolicyKind,
} from "./security.js";

export type EnrollmentCommand =
  | { type: "registration.policy"; manual: boolean; approval: boolean }
  | { type: "registration.decide"; id: string; approve: boolean }
  | {
      type: "provider.save";
      id: string;
      create: boolean;
      enabled: boolean;
      settings: ProviderSettings;
      secret: string;
    }
  | { type: "provider.delete"; id: string };

export type AdminCommand =
  | EnrollmentCommand
  | { employeeId: string | null; email: string; roleId: RoleId; type: "user.create" }
  | {
      accountId: AccountId;
      directGrants: PermissionGrant[];
      roleId: RoleId;
      type: "user.access.update";
    }
  | { accountId: AccountId; active: boolean; type: "user.active.update" }
  | { accountId: AccountId; type: "user.password.reset" }
  | { accountId: AccountId; type: "user.sessions.revoke" }
  | { accountId: AccountId; currentPassword: string; email: string; type: "user.email.update" }
  | {
      hideEmployeesWhenUnread: boolean;
      read: AccessAudience;
      resourceId: string;
      resourceKind: ResourcePolicyKind;
      type: "policy.update";
      write: AccessAudience;
    };

export type AdminCommandResult = { temporaryPassword?: string };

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
  system_key: "employee" | "superAdmin";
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
