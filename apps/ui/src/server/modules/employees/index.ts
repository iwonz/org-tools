import { randomUUID } from "node:crypto";
import type {
  EmployeeImportCommand,
  OrganizationDocument,
  OrganizationEmployee,
} from "@org-tools/types";
import { reviewEmployees } from "@/lib/modules/employees";

export function prepareEmployeeImport(
  command: EmployeeImportCommand,
  organization: OrganizationDocument,
) {
  const reviewed = reviewEmployees(command.rows, organization, command.rules);
  const now = new Date().toISOString();
  const additions: OrganizationEmployee[] = [];
  const edits = new Map<string, OrganizationEmployee>();
  for (const row of reviewed) {
    if (row.status === "create") {
      additions.push({ ...row.employee, id: randomUUID(), createdAt: now, updatedAt: now });
    } else if (row.status === "update") {
      edits.set(row.previous.id, { ...row.previous, ...row.employee, updatedAt: now });
    } else throw new SyntaxError();
  }
  const employees = organization.employees.map((employee) => edits.get(employee.id) ?? employee);
  return { employees: employees.concat(additions), created: additions.length, updated: edits.size };
}
