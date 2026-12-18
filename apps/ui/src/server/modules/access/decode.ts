import type { AdminCommand, PermissionGrant, ResourcePolicyKind } from "@org-tools/types";
import { parseAccessAudience } from "@/server/authorized-projection";
import { parseEnrollmentCommand } from "@/server/enrollment-admin";
import { isValidPermissionGrant } from "@/server/permissions";
import { exactRecord } from "@/server/request-security";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RESOURCE_POLICY_KINDS = new Set<ResourcePolicyKind>([
  "employeeField",
  "staffingSlot",
  "tag",
  "unit",
  "view",
]);
const record = (value: unknown): Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new SyntaxError();
  return value as Record<string, unknown>;
};

const string = (value: unknown, maximum = 320): string => {
  if (typeof value !== "string" || value.length === 0 || value.length > maximum)
    throw new SyntaxError();
  return value;
};

const uuid = <T extends string>(value: unknown): T => {
  const parsed = string(value, 36);
  if (!UUID_PATTERN.test(parsed)) throw new SyntaxError();
  return parsed as T;
};

const parseGrant = (value: unknown): PermissionGrant => {
  const input = record(value);
  exactRecord(input, ["permission", "scope"]);
  const grant = input as PermissionGrant;
  if (!isValidPermissionGrant(grant)) throw new SyntaxError();
  return grant;
};

const parseGrants = (value: unknown): PermissionGrant[] => {
  if (!Array.isArray(value) || value.length > 256) throw new SyntaxError();
  return value.map(parseGrant);
};

export const parseAdminCommand = (value: unknown): AdminCommand => {
  const input = record(value);
  const type = string(input.type, 64);
  if (type === "user.create") {
    exactRecord(input, ["employeeId", "email", "roleId", "type"]);
    return {
      employeeId: input.employeeId === null ? null : uuid(input.employeeId),
      email: string(input.email),
      roleId: uuid(input.roleId),
      type,
    };
  }
  if (type === "user.access.update") {
    exactRecord(input, ["accountId", "directGrants", "roleId", "type"]);
    return {
      accountId: uuid(input.accountId),
      directGrants: parseGrants(input.directGrants),
      roleId: uuid(input.roleId),
      type,
    };
  }
  if (type === "user.active.update") {
    exactRecord(input, ["accountId", "active", "type"]);
    if (typeof input.active !== "boolean") throw new SyntaxError();
    return { accountId: uuid(input.accountId), active: input.active, type };
  }
  if (type === "user.password.reset" || type === "user.sessions.revoke") {
    exactRecord(input, ["accountId", "type"]);
    return { accountId: uuid(input.accountId), type };
  }
  if (type === "user.email.update") {
    exactRecord(input, ["accountId", "currentPassword", "email", "type"]);
    return {
      accountId: uuid(input.accountId),
      currentPassword: string(input.currentPassword, 512),
      email: string(input.email),
      type,
    };
  }
  if (type === "policy.update") {
    exactRecord(input, [
      "hideEmployeesWhenUnread",
      "read",
      "resourceId",
      "resourceKind",
      "type",
      "write",
    ]);
    if (
      typeof input.hideEmployeesWhenUnread !== "boolean" ||
      !RESOURCE_POLICY_KINDS.has(input.resourceKind as ResourcePolicyKind)
    ) {
      throw new SyntaxError();
    }
    return {
      hideEmployeesWhenUnread: input.hideEmployeesWhenUnread,
      read: parseAccessAudience(input.read, input.resourceKind as ResourcePolicyKind),
      resourceId: string(input.resourceId),
      resourceKind: input.resourceKind as ResourcePolicyKind,
      type,
      write: parseAccessAudience(input.write, input.resourceKind as ResourcePolicyKind),
    };
  }
  return parseEnrollmentCommand(input);
};
