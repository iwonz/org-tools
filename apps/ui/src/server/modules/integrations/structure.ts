import { createHash, randomUUID } from "node:crypto";
import type { OrganizationDocument, OrgEditorUnit } from "@org-tools/types";
import type { TeamChange } from "@/lib/modules/integrations";
import { getOrgEditorUnitWidth, layoutOrgEditorUnits } from "@/lib/org-editor";
import { parseOrganizationDocument } from "@/lib/org-file";
import type { Snapshot } from "./adapter";
import type { Link } from "./plan";

export type TeamLink = { department: string; id: string; fingerprint: string };
function fingerprint(unit: OrgEditorUnit) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        unit.name,
        unit.parentId,
        unit.bossEmployeeId,
        unit.employeeIds,
        unit.employeePositions.map((p) => [p.employeeId, p.position]),
      ]),
    )
    .digest("hex");
}
function blank(id: string, now: string, order: number): OrgEditorUnit {
  return {
    id,
    name: "",
    parentId: null,
    x: 0,
    y: 0,
    collapsed: false,
    bossEmployeeId: null,
    employeeIds: [],
    employeePositions: [],
    liveFilter: null,
    noteMarkdown: "",
    staffingSlots: [],
    createdAt: now,
    updatedAt: now,
    order,
  };
}
export function structure(
  org: OrganizationDocument,
  data: Snapshot,
  people: Link[],
  managed: TeamLink[],
  enabled: boolean,
  manual: boolean,
  unresolved: boolean,
) {
  const same = { views: org.views, changes: [] as TeamChange[], managed, held: false };
  if (!enabled) return same;
  const hold = { ...same, held: true };
  const view = org.views.find((v) => v.kind === "system");
  if (!view || unresolved || !data.structure || !data.units.length || data.units.length > 4000)
    return hold;
  const existing = view.structure.units;
  const before = new Map(existing.map((u) => [u.id, u]));
  const links = new Map(managed.map((l) => [l.department, l]));
  const owned = new Set(managed.map((l) => l.id));
  if (existing.some((u) => !owned.has(u.id) && u.parentId && owned.has(u.parentId))) return hold;
  const units = new Map(data.units.map((u) => [u.id, u]));
  if (
    units.size !== data.units.length ||
    managed.some((l) => !units.has(l.department) || !before.has(l.id))
  )
    return hold;
  const now = new Date().toISOString();
  const desired = new Map<string, OrgEditorUnit>();
  let order = existing.reduce((last, u) => Math.max(last, u.order + 1), 0);
  for (const unit of data.units) {
    const link = links.get(unit.id);
    const local = link && before.get(link.id);
    if (!unit.name || local?.liveFilter) return hold;
    const next = local
      ? { ...local, employeeIds: [], employeePositions: [], bossEmployeeId: null }
      : blank(randomUUID(), now, order++);
    next.name = unit.name;
    desired.set(unit.id, next);
  }
  for (const unit of data.units) {
    let current = unit;
    let depth = 0;
    while (current.parent) {
      const parent = units.get(current.parent);
      if (!parent || ++depth > 128 || (parent.org && current.org && current.org !== parent.org))
        return hold;
      current = parent;
    }
    const next = desired.get(unit.id);
    if (next) next.parentId = desired.get(unit.parent)?.id ?? null;
  }
  const members = new Map(people.map((l) => [l.person_id, l.employee_id]));
  for (const person of data.people) {
    if (person.ended) continue;
    const employeeId = members.get(person.key);
    if (!employeeId || !person.jobs.length) return hold;
    const assigned = new Map<string, string>();
    for (const job of person.jobs) {
      const team = desired.get(job.department);
      const dept = units.get(job.department);
      if (!team || !dept || (dept.org && job.org && dept.org !== job.org)) return hold;
      if (job.leader) {
        if (team.bossEmployeeId && team.bossEmployeeId !== employeeId) return hold;
        team.bossEmployeeId = employeeId;
      }
      if (assigned.has(team.id)) {
        if (assigned.get(team.id) !== job.position) return hold;
        continue;
      }
      assigned.set(team.id, job.position);
      team.employeeIds.push(employeeId);
      team.employeePositions.push({ employeeId, position: job.position || null });
    }
  }
  const labels = new Map(
    org.employees.map((e) => [
      e.id,
      [e.firstName, e.lastName].filter(Boolean).join(" ") || e.email || e.id,
    ]),
  );
  const employee = (id: string | null | undefined) => (id ? (labels.get(id) ?? id) : "");
  const changes: TeamChange[] = [];
  const owners: TeamLink[] = [];
  const changed = new Map<string, OrgEditorUnit>();
  const names = new Map([...desired.values()].map((u) => [u.id, u.name]));
  for (const [department, team] of desired) {
    const old = before.get(team.id);
    const hash = fingerprint(team);
    owners.push({ id: team.id, department, fingerprint: hash });
    const previous = old ? fingerprint(old) : null;
    const override = !!old && links.get(department)?.fingerprint !== previous;
    if (override && !manual) return hold;
    if (!override && hash === previous) continue;
    if (old?.bossEmployeeId && !data.leadership) return hold;
    team.updatedAt = now;
    changed.set(team.id, team);
    const membersOf = (u?: OrgEditorUnit) => {
      const positions = new Map(u?.employeePositions.map((p) => [p.employeeId, p.position]));
      return new Map(u?.employeeIds.map((id) => [id, positions.get(id) ?? ""]));
    };
    const a = membersOf(old),
      b = membersOf(team);
    const difference = (left: Map<string, string>, right: Map<string, string>) =>
      [...left]
        .filter(([key, value]) => right.get(key) !== value)
        .map(([id, position]) => [employee(id), position].filter(Boolean).join(" · "));
    changes.push({
      id: department,
      name: team.name,
      oldName: old?.name ?? "",
      leader: employee(team.bossEmployeeId),
      oldLeader: employee(old?.bossEmployeeId),
      parent: names.get(team.parentId ?? "") ?? "",
      oldParent: before.get(old?.parentId ?? "")?.name ?? "",
      added: difference(b, a),
      removed: difference(a, b),
      override,
    });
  }
  if (!changes.length) return same;
  const updated = existing.map((u) => changed.get(u.id) ?? u);
  const added = [...desired.values()].filter((u) => !before.has(u.id));
  if (added.length) {
    const right = existing.reduce((x, u) => Math.max(x, u.x + getOrgEditorUnitWidth(u) + 144), 0);
    const placed = layoutOrgEditorUnits([...desired.values()], "topDown", { x: right, y: 0 });
    for (const unit of placed) if (!before.has(unit.id)) updated.push(unit);
  }
  const views = org.views.map((v) =>
    v === view ? { ...v, updatedAt: now, structure: { ...v.structure, units: updated } } : v,
  );
  try {
    parseOrganizationDocument({ ...org, views });
  } catch {
    return hold;
  }
  return { views, changes, managed: owners, held: false };
}
