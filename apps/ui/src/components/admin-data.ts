import type { AdminResource } from "@org-tools/types";
import type { UiTextKey } from "@/i18n/use-ui-text";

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
