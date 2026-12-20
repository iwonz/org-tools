import type { OrgEditorAnchorRef, OrgEditorLayoutMode, OrgEditorUnit } from "@org-tools/types";
import {
  getOrgEditorEmployeeRowSurfaceBounds,
  getOrgEditorUnitWidth,
  ORG_EDITOR_EMPLOYEE_ROW_HEIGHT,
  type OrgEditorUnitRow,
} from "@/lib/org-editor";
import { getOrgEditorRectAnchorPoint, ORG_EDITOR_RECT_ANCHOR_IDS } from "@/lib/org-editor-canvas";

type Point = { x: number; y: number };
type Bounds = Point & { height: number; width: number };
type RowLayout = {
  rows: readonly OrgEditorUnitRow[];
  heights: readonly number[];
  offsets: readonly number[];
};

export function connectionCurve(layout: OrgEditorLayoutMode, start: Point, end: Point) {
  const vertical = layout === "topDown";
  const middle = vertical ? start.y + (end.y - start.y) / 2 : start.x + (end.x - start.x) / 2;
  const first = vertical ? { x: start.x, y: middle } : { x: middle, y: start.y };
  const last = vertical ? { x: end.x, y: middle } : { x: middle, y: end.y };
  return `M ${start.x} ${start.y} C ${first.x} ${first.y}, ${last.x} ${last.y}, ${end.x} ${end.y}`;
}

export function hierarchyPath(layout: OrgEditorLayoutMode, parent: Bounds, child: Bounds) {
  const vertical = layout === "topDown";
  return connectionCurve(
    layout,
    vertical
      ? { x: parent.x + parent.width / 2, y: parent.y + parent.height }
      : { x: parent.x + parent.width, y: parent.y + parent.height / 2 },
    vertical
      ? { x: child.x + child.width / 2, y: child.y }
      : { x: child.x, y: child.y + child.height / 2 },
  );
}

export function rowSurface(unit: OrgEditorUnit, layout: RowLayout, index: number) {
  return getOrgEditorEmployeeRowSurfaceBounds({
    employeeRowHeight: layout.heights[index] ?? ORG_EDITOR_EMPLOYEE_ROW_HEIGHT,
    employeeRowOffset: layout.offsets[index] ?? 0,
    unit,
  });
}

export function sideAnchor(bounds: Bounds, id: "leftCenter" | "rightCenter") {
  return {
    x: id === "leftCenter" ? bounds.x : bounds.x + bounds.width,
    y: bounds.y + bounds.height / 2,
  };
}

export function sceneAnchor(
  ref: OrgEditorAnchorRef,
  unit: OrgEditorUnit,
  height: number,
  rows: () => RowLayout,
) {
  const { owner, anchorId } = ref;
  if (owner.type === "element" || owner.unitId !== unit.id) return null;
  const bounds = { x: unit.x, y: unit.y, width: getOrgEditorUnitWidth(unit), height };
  if (owner.type === "unit") {
    const id = ORG_EDITOR_RECT_ANCHOR_IDS.find((id) => id === anchorId);
    return id ? getOrgEditorRectAnchorPoint({ ...bounds, rotation: 0 }, id) : null;
  }
  if (anchorId !== "leftCenter" && anchorId !== "rightCenter") return null;
  const layout = rows();
  const index = layout.rows.findIndex((row) =>
    owner.type === "employee"
      ? row.type === "employee" && row.employeeId === owner.employeeId
      : row.type === "staffingSlot" && row.staffingSlot.id === owner.staffingSlotId,
  );
  if (index < 0) return null;
  return sideAnchor(unit.collapsed ? bounds : rowSurface(unit, layout, index), anchorId);
}

export { changedRows, type HistoryRow, replayRows } from "./history";
export {
  avoidUnitOverlaps,
  createUnitIdMap,
  getGroupBounds,
  getRootUnitId,
  getRootUnitIdsForUnitIds,
  layoutRootSubtreeKeepingRootPosition,
  shiftUnits,
} from "./placement";
export {
  filterSelectedItemsForUnits,
  getSelectionUnitIds,
  type OrgEditorClipboard,
  type OrgEditorClipboardController,
  rekeyCanvasElementEmployee,
  rekeyCanvasElementStaffingSlotUnit,
  remapCanvasElementForPaste,
} from "./selection";
export {
  areHistorySnapshotsEqual,
  areUnitsEqual,
  areViewSettingsEqual,
  cloneHistorySnapshot,
  cloneSelectedItem,
  cloneUnit,
  cloneViewport,
  type OrgEditorHistorySnapshot,
} from "./snapshots";
