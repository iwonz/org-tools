import type { OrgEditorLayoutMode, OrgEditorUnit, OrgEditorUnitId } from "@org-tools/types";
import {
  getOrgEditorUnitBounds,
  layoutOrgEditorUnits,
  ORG_EDITOR_GRID_SIZE,
  snapOrgEditorUnits,
} from "@/lib/org-editor";

type UnitBounds = {
  bottom: number;
  height: number;
  right: number;
  width: number;
  x: number;
  y: number;
};

const MIN_UNIT_SPACING = 30;
export const createUnitIdMap = (units: OrgEditorUnit[]) =>
  new Map(units.map((unit) => [unit.id, unit] as const));

export const getRootUnitId = (units: OrgEditorUnit[], unitId: OrgEditorUnitId) => {
  const unitById = createUnitIdMap(units);
  let currentUnit = unitById.get(unitId);
  const visitedUnitIds = new Set<OrgEditorUnitId>();

  while (currentUnit) {
    if (!currentUnit.parentId || visitedUnitIds.has(currentUnit.parentId)) {
      return currentUnit.id;
    }

    visitedUnitIds.add(currentUnit.id);
    const parentUnit = unitById.get(currentUnit.parentId);

    if (!parentUnit) {
      return currentUnit.id;
    }

    currentUnit = parentUnit;
  }

  return null;
};

export const getRootUnitIdsForUnitIds = (
  units: OrgEditorUnit[],
  unitIds: Iterable<OrgEditorUnitId>,
) => {
  const rootUnitIds = new Set<OrgEditorUnitId>();

  for (const unitId of unitIds) {
    const rootUnitId = getRootUnitId(units, unitId);

    if (rootUnitId) {
      rootUnitIds.add(rootUnitId);
    }
  }

  return [...rootUnitIds];
};

const getBoundsForUnit = (unit: OrgEditorUnit): UnitBounds => {
  const bounds = getOrgEditorUnitBounds(unit);

  return {
    ...bounds,
    bottom: bounds.y + bounds.height,
    right: bounds.x + bounds.width,
  };
};

export const getGroupBounds = (units: OrgEditorUnit[]): UnitBounds | null => {
  if (units.length === 0) return null;

  const unitBounds = units.map(getBoundsForUnit);
  const x = Math.min(...unitBounds.map((bounds) => bounds.x));
  const y = Math.min(...unitBounds.map((bounds) => bounds.y));
  const right = Math.max(...unitBounds.map((bounds) => bounds.right));
  const bottom = Math.max(...unitBounds.map((bounds) => bounds.bottom));
  const width = right - x;
  const height = bottom - y;

  return {
    bottom,
    height,
    right,
    width,
    x,
    y,
  };
};

const doUnitBoundsOverlap = (firstBounds: UnitBounds, secondBounds: UnitBounds) =>
  firstBounds.x < secondBounds.right + MIN_UNIT_SPACING &&
  firstBounds.right + MIN_UNIT_SPACING > secondBounds.x &&
  firstBounds.y < secondBounds.bottom + MIN_UNIT_SPACING &&
  firstBounds.bottom + MIN_UNIT_SPACING > secondBounds.y;

export const shiftUnits = (units: OrgEditorUnit[], offset: { x: number; y: number }) =>
  units.map((unit) => ({
    ...unit,
    x: unit.x + offset.x,
    y: unit.y + offset.y,
  }));

const snapOffsetAwayFromZero = (value: number) =>
  (value < 0 ? Math.floor(value / ORG_EDITOR_GRID_SIZE) : Math.ceil(value / ORG_EDITOR_GRID_SIZE)) *
  ORG_EDITOR_GRID_SIZE;

export const layoutRootSubtreeKeepingRootPosition = ({
  layoutMode,
  rootId,
  units,
}: {
  layoutMode: OrgEditorLayoutMode;
  rootId: OrgEditorUnitId;
  units: OrgEditorUnit[];
}) => {
  const rootUnit = units.find((unit) => unit.id === rootId);

  if (!rootUnit) return units;

  const layoutUnits = layoutOrgEditorUnits(units, layoutMode, { x: 0, y: 0 });
  const layoutRootUnit = layoutUnits.find((unit) => unit.id === rootId);

  if (!layoutRootUnit) return units;

  return shiftUnits(layoutUnits, {
    x: rootUnit.x - layoutRootUnit.x,
    y: rootUnit.y - layoutRootUnit.y,
  });
};

export const avoidUnitOverlaps = ({
  movingUnits,
  staticUnits,
}: {
  movingUnits: OrgEditorUnit[];
  staticUnits: OrgEditorUnit[];
}) => {
  let nextMovingUnits = snapOrgEditorUnits(movingUnits);

  for (let iteration = 0; iteration < 80; iteration += 1) {
    const movingBounds = getGroupBounds(nextMovingUnits);
    if (!movingBounds) return nextMovingUnits;

    const overlappingStaticBounds = staticUnits
      .map(getBoundsForUnit)
      .find((staticBounds) => doUnitBoundsOverlap(movingBounds, staticBounds));

    if (!overlappingStaticBounds) return nextMovingUnits;

    const candidateOffsets = [
      {
        x: overlappingStaticBounds.x - movingBounds.right - MIN_UNIT_SPACING,
        y: 0,
      },
      {
        x: overlappingStaticBounds.right + MIN_UNIT_SPACING - movingBounds.x,
        y: 0,
      },
      {
        x: 0,
        y: overlappingStaticBounds.y - movingBounds.bottom - MIN_UNIT_SPACING,
      },
      {
        x: 0,
        y: overlappingStaticBounds.bottom + MIN_UNIT_SPACING - movingBounds.y,
      },
    ].sort((firstOffset, secondOffset) => {
      const firstDistance = Math.abs(firstOffset.x) + Math.abs(firstOffset.y);
      const secondDistance = Math.abs(secondOffset.x) + Math.abs(secondOffset.y);

      return firstDistance - secondDistance;
    });

    const candidateOffset = candidateOffsets[0] ?? { x: 0, y: 0 };
    nextMovingUnits = shiftUnits(nextMovingUnits, {
      x: snapOffsetAwayFromZero(candidateOffset.x),
      y: snapOffsetAwayFromZero(candidateOffset.y),
    });
  }

  return nextMovingUnits;
};
