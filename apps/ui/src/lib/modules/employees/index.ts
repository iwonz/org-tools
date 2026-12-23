import type {
  EmployeeImportCommand,
  OrganizationDocument,
  OrganizationEmployee,
} from "@org-tools/types";
import { describeError, type UiMessageDescriptor, uiMessage } from "@/i18n/messages";
import { createEmployeeIdentityKey, normalizeEmployeeIdentityPart } from "@/lib/employee-id";
import { employeeReader, type ImportedEmployee, importIdentity } from "./fields";
import { employeeImportLabels } from "./source";

export * from "./source";

type Rules = EmployeeImportCommand["rules"];
type Identity = Pick<
  OrganizationEmployee,
  "firstName" | "lastName" | "email" | "phone" | "username"
>;
type Criterion = "email" | "identity" | "phone" | "username";
type Directory = Pick<OrganizationDocument, "employeeFieldDefinitions" | "tags" | "employees">;
type FieldChange = { field: string; before: unknown; after: unknown };

export type EmployeeReview =
  | { status: "create"; employee: ImportedEmployee }
  | {
      status: "update";
      employee: ImportedEmployee;
      previous: OrganizationEmployee;
      changes: FieldChange[];
    }
  | { status: "duplicate"; criterion: Criterion; sourceRow: number }
  | { status: "invalid"; issue: UiMessageDescriptor };

function duplicateKeys(employee: Identity, rules: Rules) {
  const keys = new Map<Criterion, string>();
  if (employee.email) keys.set("email", normalizeEmployeeIdentityPart(employee.email));
  keys.set("identity", createEmployeeIdentityKey(employee));
  if (rules.username && employee.username)
    keys.set("username", normalizeEmployeeIdentityPart(employee.username));
  const digits = rules.phone && employee.phone?.normalize("NFKC").replace(/\D/gu, "");
  if (digits) keys.set("phone", digits);
  return keys;
}

function changesBetween(before: OrganizationEmployee, after: ImportedEmployee) {
  const changes: FieldChange[] = [];
  const compare = (field: string, a: unknown, b: unknown) => {
    if (a !== b && JSON.stringify(a) !== JSON.stringify(b))
      changes.push({ field, before: a, after: b });
  };
  for (const key of Object.keys(employeeImportLabels) as (keyof typeof employeeImportLabels)[])
    compare(key, before[key], after[key]);
  for (const [key, value] of Object.entries(after.customFieldValues))
    compare(key, before.customFieldValues[key], value);
  return changes;
}

export function reviewEmployees(
  rows: EmployeeImportCommand["rows"],
  directory: Directory,
  rules: Rules,
): EmployeeReview[] {
  const read = employeeReader(directory.employeeFieldDefinitions, directory.tags);
  // Null marks an ambiguous directory key. Never pick one of several employees.
  const existing = new Map<string, OrganizationEmployee | null>();
  for (const employee of directory.employees) {
    for (const [criterion, value] of duplicateKeys(employee, rules)) {
      const key = `${criterion}:${value}`;
      existing.set(key, existing.has(key) ? null : employee);
    }
  }
  const seen = new Map<string, number>();
  const targets = new Map<string, number>();
  const ambiguous: EmployeeReview = {
    status: "invalid",
    issue: uiMessage("Conflicting matches. Review the duplicate rules."),
  };
  return rows.map((row, i): EmployeeReview => {
    try {
      const identity = importIdentity(row);
      let previous: OrganizationEmployee | undefined;
      let matched: Criterion = "identity";
      for (const [criterion, value] of duplicateKeys(identity, rules)) {
        // A missing name and email must not identify another username-only card.
        if (
          criterion === "identity" &&
          !identity.email &&
          !identity.firstName &&
          !identity.lastName
        )
          continue;
        const found = existing.get(`${criterion}:${value}`);
        if (found === undefined) continue;
        if (!rules.updateExisting) return { status: "duplicate", criterion, sourceRow: 0 };
        if (!found || (previous && found.id !== previous.id)) return ambiguous;
        if (!previous) matched = criterion;
        previous = found;
      }
      const employee = read(row, previous);
      const earlier = previous && targets.get(previous.id);
      if (earlier) return { status: "duplicate", criterion: matched, sourceRow: earlier };
      const keys = duplicateKeys(employee, rules);
      for (const [criterion, value] of keys) {
        const key = `${criterion}:${value}`;
        const found = existing.get(key);
        if (found !== undefined && (!previous || found?.id !== previous.id))
          return previous ? ambiguous : { status: "duplicate", criterion, sourceRow: 0 };
        const sourceRow = seen.get(key);
        if (sourceRow) return { status: "duplicate", criterion, sourceRow };
      }
      const changes = previous ? changesBetween(previous, employee) : [];
      if (previous && !changes.length)
        return { status: "invalid", issue: uiMessage("No changes to apply.") };
      if (previous) targets.set(previous.id, i + 1);
      for (const [criterion, value] of keys) seen.set(`${criterion}:${value}`, i + 1);
      return previous
        ? { status: "update", employee, previous, changes }
        : { status: "create", employee };
    } catch (error) {
      return {
        status: "invalid",
        issue: describeError(error, "Custom Employee field value is invalid."),
      };
    }
  });
}
