import type {
  EmployeeId,
  OrgEditorCanvasElement,
  OrgEditorCanvasViewport,
  OrgEditorEmployeePosition,
  OrgEditorLayoutMode,
  OrgEditorSelectedItem,
  OrgEditorStaffingSlot,
  OrgEditorUnit,
  OrgEditorViewSettings,
} from "@org-tools/types";
import { cloneEmployeeLiveFilterRule } from "@/lib/live-unit-filter";
import { cloneOrgEditorCanvasElement } from "@/lib/org-editor-canvas";
import { recordOrgEditorPerformance } from "@/lib/org-editor-performance";

export type OrgEditorHistorySnapshot = {
  canvasElements: OrgEditorCanvasElement[];
  settings: OrgEditorViewSettings;
  layoutMode: OrgEditorLayoutMode;
  units: OrgEditorUnit[];
};

export const cloneUnit = (unit: OrgEditorUnit): OrgEditorUnit => ({
  ...unit,
  collapsed: unit.collapsed ?? false,
  employeeIds: !unit.liveFilter ? [...unit.employeeIds] : [],
  employeePositions: (unit.employeePositions ?? []).map((employeePosition) => ({
    ...employeePosition,
  })),
  liveFilter: unit.liveFilter ? cloneEmployeeLiveFilterRule(unit.liveFilter) : null,
  staffingSlots: unit.staffingSlots.map((slot) => ({
    ...slot,
    tags: slot.tags.map((tag) => ({ ...tag })),
  })),
  order: Number.isFinite(unit.order) ? unit.order : 0,
});

export const cloneSelectedItem = (item: OrgEditorSelectedItem): OrgEditorSelectedItem => ({
  ...item,
});

export const cloneViewport = (viewport: OrgEditorCanvasViewport): OrgEditorCanvasViewport => ({
  ...viewport,
});

export const cloneHistorySnapshot = (
  snapshot: OrgEditorHistorySnapshot,
): OrgEditorHistorySnapshot => {
  recordOrgEditorPerformance("historySnapshots");
  return {
    canvasElements: snapshot.canvasElements.map(cloneOrgEditorCanvasElement),
    settings: { ...snapshot.settings },
    layoutMode: snapshot.layoutMode,
    units: snapshot.units.map(cloneUnit),
  };
};

const areEmployeeIdsEqual = (firstIds: EmployeeId[], secondIds: EmployeeId[]) => {
  if (firstIds.length !== secondIds.length) return false;

  return firstIds.every((employeeId, index) => employeeId === secondIds[index]);
};

const areEmployeePositionsEqual = (
  firstPositions: OrgEditorEmployeePosition[],
  secondPositions: OrgEditorEmployeePosition[],
) => {
  if (firstPositions.length !== secondPositions.length) return false;

  return firstPositions.every((firstPosition, index) => {
    const secondPosition = secondPositions[index];

    return (
      secondPosition !== undefined &&
      firstPosition.employeeId === secondPosition.employeeId &&
      firstPosition.position === secondPosition.position
    );
  });
};

const areStaffingSlotsEqual = (
  firstSlots: OrgEditorStaffingSlot[],
  secondSlots: OrgEditorStaffingSlot[],
) =>
  firstSlots.length === secondSlots.length &&
  firstSlots.every((slot, index) => {
    const secondSlot = secondSlots[index];
    return (
      secondSlot !== undefined &&
      slot.id === secondSlot.id &&
      slot.name === secondSlot.name &&
      JSON.stringify(slot.tags) === JSON.stringify(secondSlot.tags)
    );
  });

export const areUnitsEqual = (
  firstUnits: OrgEditorUnit[],
  secondUnits: OrgEditorUnit[],
  ignoreGeometry = false,
) => {
  if (firstUnits === secondUnits) return true;
  if (firstUnits.length !== secondUnits.length) return false;

  return firstUnits.every((firstUnit, index) => {
    const secondUnit = secondUnits[index];
    if (!secondUnit) return false;
    if (firstUnit === secondUnit) return true;

    return (
      firstUnit.id === secondUnit.id &&
      firstUnit.parentId === secondUnit.parentId &&
      firstUnit.name === secondUnit.name &&
      firstUnit.noteMarkdown === secondUnit.noteMarkdown &&
      firstUnit.order === secondUnit.order &&
      (ignoreGeometry ||
        (firstUnit.x === secondUnit.x &&
          firstUnit.y === secondUnit.y &&
          firstUnit.updatedAt === secondUnit.updatedAt)) &&
      firstUnit.bossEmployeeId === secondUnit.bossEmployeeId &&
      firstUnit.collapsed === secondUnit.collapsed &&
      firstUnit.createdAt === secondUnit.createdAt &&
      JSON.stringify(firstUnit.liveFilter) === JSON.stringify(secondUnit.liveFilter) &&
      areEmployeeIdsEqual(firstUnit.employeeIds, secondUnit.employeeIds) &&
      areEmployeePositionsEqual(firstUnit.employeePositions, secondUnit.employeePositions) &&
      areStaffingSlotsEqual(firstUnit.staffingSlots, secondUnit.staffingSlots)
    );
  });
};

export const areHistorySnapshotsEqual = (
  firstSnapshot: OrgEditorHistorySnapshot,
  secondSnapshot: OrgEditorHistorySnapshot,
) =>
  JSON.stringify(firstSnapshot.canvasElements) === JSON.stringify(secondSnapshot.canvasElements) &&
  areViewSettingsEqual(firstSnapshot.settings, secondSnapshot.settings) &&
  firstSnapshot.layoutMode === secondSnapshot.layoutMode &&
  areUnitsEqual(firstSnapshot.units, secondSnapshot.units);

export const areViewSettingsEqual = (a: OrgEditorViewSettings, b: OrgEditorViewSettings) =>
  areEmployeeIdsEqual(a.excludedEmployeeTagIds ?? [], b.excludedEmployeeTagIds ?? []) &&
  a.groupByTag === b.groupByTag &&
  a.showTagCloud === b.showTagCloud &&
  a.distributedColor === b.distributedColor &&
  a.undistributedColor === b.undistributedColor;
