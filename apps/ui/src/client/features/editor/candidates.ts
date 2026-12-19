import type { OrgEditorLayoutMode, OrgEditorUnit, OrgEditorUnitId } from "@org-tools/types";
import type { DragState } from "./gestures";
import type { OrgEditorContextMenu } from "./menu-state";

export const getPrimaryOrgEditorRootUnit = (
  units: OrgEditorUnit[],
  layoutMode: OrgEditorLayoutMode,
) => {
  if (units.length === 0) return null;

  const unitById = new Map(units.map((unit) => [unit.id, unit] as const));
  const childrenByParentId = new Map<OrgEditorUnitId | null, OrgEditorUnit[]>();

  for (const unit of units) {
    const parentId = unit.parentId && unitById.has(unit.parentId) ? unit.parentId : null;
    const siblings = childrenByParentId.get(parentId) ?? [];

    siblings.push(unit);
    childrenByParentId.set(parentId, siblings);
  }

  const roots = childrenByParentId.get(null) ?? units;
  const getSubtreeMaxDepth = (rootUnit: OrgEditorUnit) => {
    let maxDepth = 1;
    const visitedUnitIds = new Set<OrgEditorUnitId>();
    const stack = [{ depth: 1, unit: rootUnit }];

    while (stack.length > 0) {
      const current = stack.pop();
      if (!current || visitedUnitIds.has(current.unit.id)) continue;

      visitedUnitIds.add(current.unit.id);
      maxDepth = Math.max(maxDepth, current.depth);

      for (const childUnit of childrenByParentId.get(current.unit.id) ?? []) {
        stack.push({ depth: current.depth + 1, unit: childUnit });
      }
    }

    return maxDepth;
  };

  return (
    [...roots]
      .map((unit) => ({ depth: getSubtreeMaxDepth(unit), unit }))
      .sort((firstCandidate, secondCandidate) => {
        if (firstCandidate.depth !== secondCandidate.depth) {
          return secondCandidate.depth - firstCandidate.depth;
        }

        if (layoutMode === "leftRight") {
          return (
            firstCandidate.unit.x - secondCandidate.unit.x ||
            firstCandidate.unit.y - secondCandidate.unit.y
          );
        }

        return (
          firstCandidate.unit.y - secondCandidate.unit.y ||
          firstCandidate.unit.x - secondCandidate.unit.x
        );
      })[0]?.unit ?? null
  );
};

export function pinnedUnits({
  dragState,
  contextMenu,
  exportUnitId,
  searchPinnedUnitId,
}: {
  dragState: DragState | null;
  contextMenu: OrgEditorContextMenu | null;
  exportUnitId: OrgEditorUnitId | null;
  searchPinnedUnitId: OrgEditorUnitId | null;
}) {
  const connectionDragUnitId = dragState?.type === "connection" ? dragState.unitId : null;

  const unitIds = new Set<OrgEditorUnitId>();

  if (searchPinnedUnitId) {
    unitIds.add(searchPinnedUnitId);
  }

  if (exportUnitId) {
    unitIds.add(exportUnitId);
  }

  if (contextMenu?.type === "employees") {
    unitIds.add(contextMenu.unitId);
  }

  if (contextMenu?.type === "units") {
    unitIds.add(contextMenu.anchorUnitId);
  }

  if (connectionDragUnitId) {
    unitIds.add(connectionDragUnitId);
  }

  if (dragState?.type === "unit") {
    for (const unitId of dragState.selectedUnitIds) unitIds.add(unitId);
  }
  if (dragState?.type === "canvasElement") {
    for (const position of dragState.startUnitPositions) unitIds.add(position.unitId);
  }

  return unitIds;
}
