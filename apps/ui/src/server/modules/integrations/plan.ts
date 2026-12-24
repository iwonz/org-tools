import { randomUUID } from "node:crypto";
import type { OrganizationDocument, OrganizationEmployee } from "@org-tools/types";
import { uiMessage } from "@/i18n/messages";
import {
  isMatchGroups,
  mapEmployeeRows,
  matchFields,
  reviewEmployees,
  suggestEmployeeFields,
} from "@/lib/modules/employees";
import {
  type Actions,
  events,
  type Plan,
  policies,
  type ReviewRow,
  type Setup,
} from "@/lib/modules/integrations";
import { exactRecord } from "@/server/request-security";
import type { Snapshot } from "./adapter";

export type Link = {
  source_id: string;
  person_id: string;
  employee_id: string;
  checkpoint?: { jobs: string[]; fingerprint: string; ended: boolean } | null;
};
export function setup(data: Snapshot, org: OrganizationDocument, saved: Plan | null): Setup {
  const definitions = org.employeeFieldDefinitions;
  const sample = data.people.find((p) => !p.ended)?.values ?? {};
  const mapping = saved
    ? new Map(
        saved.mapping.filter(([k, f]) => data.keys.includes(k) && matchFields(definitions).has(f)),
      )
    : suggestEmployeeFields(data.keys, definitions);
  return {
    definitions,
    sample,
    keys: data.keys,
    structure: data.structure,
    plan: {
      syncTeams: !!(saved?.syncTeams && data.structure),
      actions: saved?.actions ?? {
        hire: "auto",
        transfer: "auto",
        termination: saved ? "review" : "auto",
        return: "review",
      },
      mapping: [...mapping],
      rules: saved?.rules ?? {
        updateExisting: true,
        groups: data.keys.includes("Email") ? [["email"]] : [["firstName", "lastName"]],
      },
      capability: data.capability,
    },
  };
}
export function parsePlan(value: unknown, data: Snapshot, org: OrganizationDocument): Plan {
  const v = exactRecord(value, ["mapping", "rules", "capability", "actions", "syncTeams"]);
  const targets = matchFields(org.employeeFieldDefinitions);
  if (
    typeof v.syncTeams !== "boolean" ||
    (v.syncTeams && !data.structure) ||
    v.capability !== data.capability ||
    !Array.isArray(v.mapping) ||
    !v.mapping.length ||
    v.mapping.length > data.keys.length ||
    !v.mapping.every(
      (e) => Array.isArray(e) && e.length === 2 && data.keys.includes(e[0]) && targets.has(e[1]),
    )
  )
    throw new SyntaxError();
  const mapping = new Map<string, string>(v.mapping);
  if (mapping.size !== v.mapping.length || new Set(mapping.values()).size !== mapping.size)
    throw new SyntaxError();
  const grouped = !!v.rules && typeof v.rules === "object" && "groups" in v.rules;
  const r = exactRecord(
    v.rules,
    grouped ? ["groups", "updateExisting"] : ["phone", "username", "updateExisting"],
  );
  if (typeof r.updateExisting !== "boolean") throw new SyntaxError();
  const { updateExisting } = r;
  const actions = exactRecord(v.actions, events) as Actions;
  if (!events.every((k) => policies.includes(actions[k]))) throw new SyntaxError();
  const base = {
    syncTeams: v.syncTeams,
    actions,
    mapping: [...mapping],
    capability: data.capability,
  };
  if (grouped) {
    if (!isMatchGroups(r.groups) || r.groups.flat().some((f) => ![...mapping.values()].includes(f)))
      throw new SyntaxError();
    return { ...base, rules: { groups: r.groups, updateExisting } };
  }
  if (r.phone !== false || r.username !== false) throw new SyntaxError();
  return { ...base, rules: { phone: false, username: false, updateExisting } };
}

export function reconcile(
  source: string,
  data: Snapshot,
  org: OrganizationDocument,
  plan: Plan,
  links: Link[],
) {
  const owned = new Map(
    links.filter((l) => l.source_id === source).map((l) => [l.person_id, l.employee_id]),
  );
  const reserved = new Set(links.map((l) => l.employee_id));
  const active = data.people.filter((p) => !p.ended);
  const rows = mapEmployeeRows(
    { rows: active.map((p) => p.values), examples: new Map(), keys: data.keys },
    new Map(plan.mapping),
  );
  const reviews = reviewEmployees(
    rows,
    org,
    plan.rules,
    active.map((p) => owned.get(p.key)),
  );
  const conflicts = new Set(
    reviews.flatMap((r) => (r.status === "duplicate" && r.sourceRow ? [r.sourceRow - 1] : [])),
  );
  const changed = new Map<string, OrganizationEmployee>();
  const additions: OrganizationEmployee[] = [];
  const attach: Link[] = [];
  const now = new Date().toISOString();
  const output = active.map((p, i): ReviewRow => {
    const employee = reviews[i];
    const base = {
      key: p.key,
      name:
        [p.values.FirstName, p.values.LastName].filter(Boolean).join(" ") ||
        p.values.Description ||
        p.key,
    };
    const skip = { ...base, status: "skipped" as const };
    if (!employee || employee.status === "duplicate" || conflicts.has(i))
      return { ...skip, issue: uiMessage("Conflicting matches. Review the duplicate rules.") };
    if (employee.status === "invalid") return { ...skip, issue: employee.issue };
    const current = employee.status === "update" ? employee.previous : undefined;
    if (current && reserved.has(current.id) && owned.get(p.key) !== current.id)
      return { ...skip, issue: uiMessage("Already linked to another person.") };
    const id = current?.id ?? randomUUID();
    if (!owned.has(p.key)) attach.push({ source_id: source, employee_id: id, person_id: p.key });
    if (employee.status === "create") {
      additions.push({ ...employee.employee, id, createdAt: now, updatedAt: now });
      return {
        ...base,
        status: "create",
        changes: Object.entries(rows[i] ?? {})
          .filter(([, v]) => !!v)
          .map(([field, after]) => ({ field, before: null, after })),
      };
    }
    if (!employee.changes.length) return { ...base, status: "linked" };
    changed.set(id, { ...employee.previous, ...employee.employee, updatedAt: now });
    return { ...base, status: "update", changes: employee.changes };
  });
  const employees = org.employees.map((e) => changed.get(e.id) ?? e).concat(additions);
  return {
    employees,
    attach,
    summary: {
      rows: output,
      created: additions.length,
      updated: changed.size,
      skipped: output.filter((r) => r.status === "skipped").length,
    },
  };
}
