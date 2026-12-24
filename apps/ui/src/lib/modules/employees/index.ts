import type {
  EmployeeImportCommand,
  OrganizationDocument,
  OrganizationEmployee,
} from "@org-tools/types";
import { describeError, type UiMessageDescriptor, uiMessage } from "@/i18n/messages";
import { employeeReader, type ImportedEmployee } from "./fields";
import { constraints, emailKey, matcher } from "./matching";
import { employeeImportLabels } from "./source";

export { isMatchGroups, matchFields, maxMatchFields, maxMatchGroups } from "./matching";
export * from "./source";

type Rules = EmployeeImportCommand["rules"];
type Directory = Pick<OrganizationDocument, "employeeFieldDefinitions" | "tags" | "employees">;
type FieldChange = { field: string; before: unknown; after: unknown };

export type EmployeeReview =
  | { status: "create"; employee: ImportedEmployee }
  | {
      status: "update";
      employee: ImportedEmployee;
      previous: OrganizationEmployee;
      criterion: string[];
      changes: FieldChange[];
    }
  | { status: "duplicate"; criterion: string[]; sourceRow: number }
  | { status: "invalid"; issue: UiMessageDescriptor };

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
  bindings?: readonly (string | undefined)[],
): EmployeeReview[] {
  const read = employeeReader(directory.employeeFieldDefinitions, directory.tags);
  const keysFor = matcher(rules, directory.employeeFieldDefinitions);
  // Null marks an ambiguous directory key. Never pick one of several employees.
  const existing = new Map<string, OrganizationEmployee | null>();
  for (const employee of directory.employees) {
    for (const { key } of [...keysFor(employee), ...constraints(employee)]) {
      const owner = existing.get(key);
      existing.set(key, owner === undefined || owner?.id === employee.id ? employee : null);
    }
  }
  const byId = new Map(directory.employees.map((e) => [e.id, e]));
  const seen = new Map<string, number>();
  const targets = new Map<string, number>();
  const ambiguous: EmployeeReview = {
    status: "invalid",
    issue: uiMessage("Conflicting matches. Review the duplicate rules."),
  };
  return rows.map((row, i): EmployeeReview => {
    try {
      const { incoming, complete } = read(row);
      const keys = keysFor(incoming);
      const bound = bindings?.[i];
      let previous = bound ? byId.get(bound) : undefined;
      if (bound && !previous) return ambiguous;
      let matched: string[] = [];
      for (const { key, criterion } of keys) {
        const found = existing.get(key);
        if (found === undefined) continue;
        if (!found || (previous && found.id !== previous.id)) return ambiguous;
        if (!previous) matched = criterion;
        previous = found;
      }
      if (previous && !rules.updateExisting)
        return { status: "duplicate", criterion: matched, sourceRow: 0 };
      if ("groups" in rules && incoming.email) {
        const owner = existing.get(emailKey(incoming.email));
        if (owner !== undefined && (!previous || previous.id !== owner?.id))
          return {
            status: "invalid",
            issue: uiMessage("Email belongs to a card outside this rule."),
          };
      }
      if ("groups" in rules && !keys.length) {
        return {
          status: "invalid",
          issue: uiMessage("No complete match group. Check the mapped values."),
        };
      }
      const employee = complete(previous);
      const earlier = previous && targets.get(previous.id);
      if (earlier) return { status: "duplicate", criterion: matched, sourceRow: earlier };
      // Uniqueness can veto a write but must never choose a different update target.
      const unique = constraints(employee);
      for (const { key, criterion } of unique) {
        const owner = existing.get(key);
        if (owner !== undefined && (!previous || owner?.id !== previous.id)) {
          return {
            status: "invalid",
            issue: uiMessage(
              criterion[0] === "email"
                ? "Email belongs to a card outside this rule."
                : "Name and email belong to a card outside this rule.",
            ),
          };
        }
      }
      const finalKeys = previous ? keysFor(employee) : keys;
      for (const { key } of finalKeys) {
        const found = existing.get(key);
        if (found !== undefined && found?.id !== previous?.id) return ambiguous;
      }
      const reserved = [...finalKeys, ...unique];
      for (const { key, criterion } of reserved) {
        const sourceRow = seen.get(key);
        if (sourceRow) return { status: "duplicate", criterion, sourceRow };
      }
      const changes = previous ? changesBetween(previous, employee) : [];
      if (!bindings && previous && !changes.length)
        return { status: "invalid", issue: uiMessage("No changes to apply.") };
      if (previous) targets.set(previous.id, i + 1);
      for (const { key } of reserved) seen.set(key, i + 1);
      return previous
        ? { status: "update", employee, previous, changes, criterion: matched }
        : { status: "create", employee };
    } catch (error) {
      return {
        status: "invalid",
        issue: describeError(error, "Custom Employee field value is invalid."),
      };
    }
  });
}
