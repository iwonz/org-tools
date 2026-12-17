import { isDeepStrictEqual } from "node:util";
import type { OrganizationDocument } from "@org-tools/types";

type Entity = { id: string };

// Group bulk changes by operation. Only stable identifiers leave this function.
export function organizationEvents(previous: OrganizationDocument, next: OrganizationDocument) {
  const events: { action: string; targetIds: string[] }[] = [];
  const compare = <T extends Entity>(
    kind: string,
    before: T[],
    after: T[],
    select: (item: T) => unknown = (item) => item,
  ) => {
    const old = new Map(before.map((item) => [item.id, item]));
    const added: string[] = [],
      edited: string[] = [];
    for (const item of after) {
      const original = old.get(item.id);
      if (!original) added.push(item.id);
      else if (!isDeepStrictEqual(select(original), select(item))) edited.push(item.id);
      old.delete(item.id);
    }
    for (const [verb, ids] of [
      ["create", added],
      ["update", edited],
      ["delete", [...old.keys()]],
    ] as const)
      if (ids.length) events.push({ action: kind + "." + verb, targetIds: ids.slice(0, 100) });
  };
  compare("employee", previous.employees, next.employees, ({ updatedAt, ...values }) => values);
  compare("field", previous.employeeFieldDefinitions, next.employeeFieldDefinitions);
  compare("tag", previous.tags, next.tags);
  compare("view", previous.views, next.views, (view) => [
    view.name,
    view.structure.settings,
    view.structure.canvasElements,
  ]);
  const oldUnits = previous.views.flatMap((view) => view.structure.units);
  const units = next.views.flatMap((view) => view.structure.units);
  compare("unit", oldUnits, units, ({ updatedAt, staffingSlots, ...values }) => values);
  compare(
    "slot",
    oldUnits.flatMap((u) => u.staffingSlots.map((slot) => ({ ...slot, unitId: u.id }))),
    units.flatMap((u) => u.staffingSlots.map((slot) => ({ ...slot, unitId: u.id }))),
  );
  const byId = new Map(oldUnits.map((unit) => [unit.id, unit]));
  const assignments = units.filter((unit) => {
    const old = byId.get(unit.id);
    return (
      old &&
      (old.bossEmployeeId !== unit.bossEmployeeId ||
        !isDeepStrictEqual(old.employeeIds, unit.employeeIds) ||
        !isDeepStrictEqual(old.employeePositions, unit.employeePositions) ||
        !isDeepStrictEqual(old.liveFilter, unit.liveFilter))
    );
  });
  if (assignments.length)
    events.push({
      action: "assignments.update",
      targetIds: assignments.slice(0, 100).map((u) => u.id),
    });
  return events;
}
