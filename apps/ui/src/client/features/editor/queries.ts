import type {
  OrgEditorAnchorRef,
  OrgEditorCanvasElement,
  OrgEditorCanvasElementId,
  OrgEditorCanvasViewport,
  OrgEditorSelectedItem,
  OrgEditorUnit,
  OrgEditorUnitId,
} from "@org-tools/types";
import type { RefObject } from "react";
import { useCallback, useMemo } from "react";
import {
  createEditorDistributionConnection,
  editorDistributionConnectionIntersectsRect,
  getEditorDistributionPlacement,
  getEditorDistributionSelection,
  getEditorEmployeeOtherUnitIds,
} from "@/lib/editor-distribution";
import { rowSurface, sceneAnchor, sideAnchor } from "@/lib/modules/editor";
import {
  findOrgEditorEmployeeRowIndex,
  getOrgEditorEmployeeRowLayout,
  getOrgEditorUnitBounds,
  getOrgEditorUnitDescendantIds,
  getOrgEditorUnitHeight,
  isPointInsideRect,
  ORG_EDITOR_UNIT_BORDER_WIDTH,
  ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING,
  ORG_EDITOR_UNIT_HEADER_HEIGHT,
} from "@/lib/org-editor";
import {
  createOrgEditorCanvasDependencyIndexes,
  getOrgEditorCanvasDependentClosure,
  getOrgEditorCanvasElementAnchorPoint,
  getOrgEditorCanvasElementBounds,
  getOrgEditorCanvasElementsBounds,
  getOrgEditorRectAnchorPoint,
  moveOrgEditorArrowEndpointPreservingShape,
  ORG_EDITOR_ARROW_ANCHOR_IDS,
  ORG_EDITOR_EMPLOYEE_ANCHOR_IDS,
  ORG_EDITOR_RECT_ANCHOR_IDS,
  resolveOrgEditorCanvasElementSubset,
  resolveOrgEditorCanvasElements,
} from "@/lib/org-editor-canvas";
import { createSpatialIndex } from "@/lib/org-editor-interaction";
import type { OrgEditorStore } from "@/stores/org-editor-store";
import { pinnedUnits } from "./candidates";
import type { EditorDisplay } from "./display";
import {
  canvasRectsIntersect,
  type DragState,
  getCanvasElementDragPreview,
  isPointInsideCanvasElement,
  type OrgEditorAnchorCandidate,
} from "./gestures";
import type { OrgEditorContextMenu } from "./menu-state";
import {
  type CanvasPoint,
  type CanvasRect,
  MIN_CANVAS_SCALE,
  type ScreenPoint,
} from "./primitives";
import type { OrgEditorConnectionEntry } from "./scene";

const ORG_EDITOR_SPATIAL_CELL_SIZE = 512;
type OrgEditorAnchorTarget = {
  anchors: OrgEditorAnchorCandidate[];
  bounds: CanvasRect;
  nearest: OrgEditorAnchorCandidate | null;
  ownerKey: string;
  rotation: number;
};

export function useEditorSceneQueries({
  editor,
  display,
  dragState,
  selectionPreview,
  contextMenu,
  exportUnitId,
  searchPinnedUnitId,
  renderViewportRef,
  visibleWorldRect,
  unitDragDelta,
  sourceCanvasElementById,
  screenToCanvasPoint,
}: {
  editor: OrgEditorStore;
  display: Pick<
    EditorDisplay,
    | "unitById"
    | "displayUnits"
    | "distributionModeUnitIdSet"
    | "distributionUnitIdsByEmployeeId"
    | "employeeById"
    | "unitGeometryRevision"
  >;
  dragState: DragState | null;
  selectionPreview: OrgEditorSelectedItem[] | null;
  contextMenu: OrgEditorContextMenu | null;
  exportUnitId: OrgEditorUnitId | null;
  searchPinnedUnitId: OrgEditorUnitId | null;
  renderViewportRef: RefObject<OrgEditorCanvasViewport>;
  visibleWorldRect: CanvasRect;
  unitDragDelta: CanvasPoint | null;
  sourceCanvasElementById: Map<OrgEditorCanvasElementId, OrgEditorCanvasElement>;
  screenToCanvasPoint: (point: ScreenPoint) => CanvasPoint;
}) {
  const {
    unitById,
    displayUnits,
    distributionModeUnitIdSet,
    distributionUnitIdsByEmployeeId,
    employeeById,
    unitGeometryRevision,
  } = display;
  const selectedCanvasElementIds = editor.selectedElementIds;
  const viewSettings = editor.settings;
  const pinnedVisibleUnitIds = useMemo(
    () => pinnedUnits({ dragState, contextMenu, exportUnitId, searchPinnedUnitId }),
    [contextMenu, dragState, exportUnitId, searchPinnedUnitId],
  );
  const unitSpatialIndex = useMemo(() => {
    void unitGeometryRevision;
    return createSpatialIndex(
      displayUnits,
      (unit) => getOrgEditorUnitBounds(unit),
      ORG_EDITOR_SPATIAL_CELL_SIZE,
    );
  }, [displayUnits, unitGeometryRevision]);
  const visibleUnitQuery = useMemo(
    () => unitSpatialIndex.query(visibleWorldRect),
    [unitSpatialIndex, visibleWorldRect],
  );

  const unitPreviewPositionById = useMemo(() => {
    const positions = new Map<OrgEditorUnitId, CanvasPoint>();
    if ((dragState?.type !== "unit" && dragState?.type !== "canvasElement") || !unitDragDelta) {
      return positions;
    }

    for (const position of dragState.startUnitPositions) {
      positions.set(position.unitId, {
        x: position.x + unitDragDelta.x,
        y: position.y + unitDragDelta.y,
      });
    }

    return positions;
  }, [dragState, unitDragDelta]);

  const withUnitPreviewPosition = useCallback(
    (unit: OrgEditorUnit) => {
      const position = unitPreviewPositionById.get(unit.id);
      return position ? { ...unit, ...position } : unit;
    },
    [unitPreviewPositionById],
  );

  const draggedCanvasElements = useMemo(() => {
    if (dragState?.type === "canvasArrowCreate") {
      const currentPoint = screenToCanvasPoint(dragState.currentScreenPoint);
      return [moveOrgEditorArrowEndpointPreservingShape(dragState.draft, "end", currentPoint)];
    }
    if (dragState?.type !== "canvasElement") return [];
    return getCanvasElementDragPreview(
      dragState,
      screenToCanvasPoint(dragState.currentScreenPoint),
    );
  }, [dragState, screenToCanvasPoint]);
  const resolveExternalCanvasAnchorForPositions = useCallback(
    (
      ref: OrgEditorAnchorRef,
      positionByUnitId?: ReadonlyMap<OrgEditorUnitId, CanvasPoint>,
    ): CanvasPoint | null => {
      void unitGeometryRevision;
      if (ref.owner.type === "element") return null;
      const unit = unitById.get(ref.owner.unitId);
      if (!unit) return null;
      const position = positionByUnitId?.get(unit.id);
      const positionedUnit = position ? { ...unit, ...position } : unit;
      return sceneAnchor(ref, positionedUnit, getOrgEditorUnitHeight(positionedUnit), () =>
        getOrgEditorEmployeeRowLayout(positionedUnit),
      );
    },
    [unitById, unitGeometryRevision],
  );
  const resolveExternalCanvasAnchor = useCallback(
    (ref: OrgEditorAnchorRef) => resolveExternalCanvasAnchorForPositions(ref),
    [resolveExternalCanvasAnchorForPositions],
  );
  const resolvePreviewExternalCanvasAnchor = useCallback(
    (ref: OrgEditorAnchorRef) =>
      resolveExternalCanvasAnchorForPositions(ref, unitPreviewPositionById),
    [resolveExternalCanvasAnchorForPositions, unitPreviewPositionById],
  );
  const canvasElementById = sourceCanvasElementById;
  const canvasElementOrderById = useMemo(
    () => new Map(editor.canvasElements.map((element, index) => [element.id, index] as const)),
    [editor.canvasElements],
  );
  const canvasDependencyIndexes = useMemo(
    () => createOrgEditorCanvasDependencyIndexes(editor.canvasElements),
    [editor.canvasElements],
  );
  const committedResolvedCanvasElementById = useMemo(
    () =>
      resolveOrgEditorCanvasElements({
        elements: editor.canvasElements,
        resolveExternalAnchor: resolveExternalCanvasAnchor,
      }),
    [editor.canvasElements, resolveExternalCanvasAnchor],
  );
  const committedResolvedCanvasElements = useMemo(
    () =>
      editor.canvasElements.flatMap((element) => {
        const resolved = committedResolvedCanvasElementById.get(element.id);
        return resolved ? [resolved.element] : [];
      }),
    [committedResolvedCanvasElementById, editor.canvasElements],
  );
  const canvasElementSpatialIndex = useMemo(
    () =>
      createSpatialIndex(
        committedResolvedCanvasElements,
        getOrgEditorCanvasElementBounds,
        ORG_EDITOR_SPATIAL_CELL_SIZE,
      ),
    [committedResolvedCanvasElements],
  );
  const previewCanvasElementIds = useMemo(() => {
    const initialIds = new Set<OrgEditorCanvasElementId>();
    if (dragState?.type === "canvasArrowCreate") {
      initialIds.add(dragState.draft.id);
    } else if (dragState?.type === "canvasElement") {
      for (const elementId of dragState.elementIds) initialIds.add(elementId);
      for (const { unitId } of dragState.startUnitPositions) {
        for (const elementId of canvasDependencyIndexes.dependentsByUnitId.get(unitId) ?? []) {
          initialIds.add(elementId);
        }
      }
    } else if (dragState?.type === "unit") {
      for (const unitId of dragState.selectedUnitIds) {
        for (const elementId of canvasDependencyIndexes.dependentsByUnitId.get(unitId) ?? []) {
          initialIds.add(elementId);
        }
      }
    }
    return getOrgEditorCanvasDependentClosure(
      initialIds,
      canvasDependencyIndexes.dependentsByElementId,
    );
  }, [canvasDependencyIndexes, dragState]);
  const previewCanvasElementSources = useMemo(() => {
    const draggedById = new Map(draggedCanvasElements.map((element) => [element.id, element]));
    return [...previewCanvasElementIds].flatMap((elementId) => {
      const element = draggedById.get(elementId) ?? canvasElementById.get(elementId);
      return element ? [element] : [];
    });
  }, [canvasElementById, draggedCanvasElements, previewCanvasElementIds]);
  const previewResolvedCanvasElementById = useMemo(
    () =>
      resolveOrgEditorCanvasElementSubset({
        elements: previewCanvasElementSources,
        fallbackResolvedById: committedResolvedCanvasElementById,
        resolveExternalAnchor: resolvePreviewExternalCanvasAnchor,
      }),
    [
      committedResolvedCanvasElementById,
      previewCanvasElementSources,
      resolvePreviewExternalCanvasAnchor,
    ],
  );
  const resolvedCanvasElementById = useMemo(
    () => new Map([...committedResolvedCanvasElementById, ...previewResolvedCanvasElementById]),
    [committedResolvedCanvasElementById, previewResolvedCanvasElementById],
  );
  const visibleCanvasElementQuery = useMemo(
    () => canvasElementSpatialIndex.query(visibleWorldRect),
    [canvasElementSpatialIndex, visibleWorldRect],
  );
  const visibleCanvasElements = useMemo(() => {
    const candidates = new Map<OrgEditorCanvasElementId, OrgEditorCanvasElement>();
    for (const committedElement of visibleCanvasElementQuery.items) {
      const element = resolvedCanvasElementById.get(committedElement.id)?.element;
      if (element) candidates.set(element.id, element);
    }
    for (const elementId of previewCanvasElementIds) {
      const element = resolvedCanvasElementById.get(elementId)?.element;
      if (
        element &&
        canvasRectsIntersect(getOrgEditorCanvasElementBounds(element), visibleWorldRect)
      ) {
        candidates.set(element.id, element);
      }
    }
    for (const elementId of selectedCanvasElementIds) {
      const element = resolvedCanvasElementById.get(elementId)?.element;
      if (element) candidates.set(element.id, element);
    }
    return [...candidates.values()]
      .filter(
        (element) =>
          selectedCanvasElementIds.has(element.id) ||
          canvasRectsIntersect(getOrgEditorCanvasElementBounds(element), visibleWorldRect),
      )
      .sort(
        (first, second) =>
          (canvasElementOrderById.get(first.id) ?? Number.MAX_SAFE_INTEGER) -
          (canvasElementOrderById.get(second.id) ?? Number.MAX_SAFE_INTEGER),
      );
  }, [
    canvasElementOrderById,
    previewCanvasElementIds,
    resolvedCanvasElementById,
    selectedCanvasElementIds,
    visibleCanvasElementQuery.items,
    visibleWorldRect,
  ]);
  const selectedCanvasElementBounds = useMemo(
    () =>
      getOrgEditorCanvasElementsBounds(
        [...selectedCanvasElementIds].flatMap((elementId) => {
          const element = resolvedCanvasElementById.get(elementId)?.element;
          return element ? [element] : [];
        }),
      ),
    [resolvedCanvasElementById, selectedCanvasElementIds],
  );

  const getCanvasAnchorTarget = useCallback(
    (point: CanvasPoint, sourceElementId?: OrgEditorCanvasElementId) => {
      const radius = 16 / Math.max(MIN_CANVAS_SCALE, renderViewportRef.current.scale);
      const queryRect = {
        height: radius * 2,
        width: radius * 2,
        x: point.x - radius,
        y: point.y - radius,
      };
      const targets: Array<
        Omit<OrgEditorAnchorTarget, "nearest"> & {
          containsPointer: boolean;
          distance: number;
          priority: number;
        }
      > = [];
      for (const unit of unitSpatialIndex.query(queryRect).items) {
        const positionedUnit = withUnitPreviewPosition(unit);
        const bounds = getOrgEditorUnitBounds(positionedUnit);
        const unitAnchors = ORG_EDITOR_RECT_ANCHOR_IDS.map((anchorId) => ({
          point: getOrgEditorRectAnchorPoint({ ...bounds, rotation: 0 }, anchorId),
          ref: { anchorId, owner: { type: "unit" as const, unitId: unit.id } },
        }));
        targets.push({
          anchors: unitAnchors,
          bounds,
          containsPointer: isPointInsideRect(point, bounds),
          distance: Math.min(
            ...unitAnchors.map((candidate) =>
              Math.hypot(candidate.point.x - point.x, candidate.point.y - point.y),
            ),
          ),
          ownerKey: `unit:${unit.id}`,
          priority: 200,
          rotation: 0,
        });
        if (!positionedUnit.collapsed) {
          const rowLayout = getOrgEditorEmployeeRowLayout(positionedUnit);
          const rowIndex = findOrgEditorEmployeeRowIndex(
            rowLayout,
            point.y -
              positionedUnit.y -
              ORG_EDITOR_UNIT_BORDER_WIDTH -
              ORG_EDITOR_UNIT_HEADER_HEIGHT -
              ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING,
          );
          const row = rowLayout.rows[rowIndex];
          if (row) {
            const employeeBounds = rowSurface(positionedUnit, rowLayout, rowIndex);
            const employeeAnchors = ORG_EDITOR_EMPLOYEE_ANCHOR_IDS.map((anchorId) => ({
              point: sideAnchor(employeeBounds, anchorId),
              ref: {
                anchorId,
                owner:
                  row.type === "employee"
                    ? { employeeId: row.employeeId, type: "employee" as const, unitId: unit.id }
                    : {
                        staffingSlotId: row.staffingSlot.id,
                        type: "staffingSlot" as const,
                        unitId: unit.id,
                      },
              },
            }));
            targets.push({
              anchors: employeeAnchors,
              bounds: employeeBounds,
              containsPointer: isPointInsideRect(point, employeeBounds),
              distance: Math.min(
                ...employeeAnchors.map((candidate) =>
                  Math.hypot(candidate.point.x - point.x, candidate.point.y - point.y),
                ),
              ),
              ownerKey:
                row.type === "employee"
                  ? `employee:${unit.id}:${row.employeeId}`
                  : `staffingSlot:${unit.id}:${row.staffingSlot.id}`,
              priority: 300,
              rotation: 0,
            });
          }
        }
      }
      for (const element of canvasElementSpatialIndex.query(queryRect).items) {
        if (element.id === sourceElementId) continue;
        const anchorIds =
          element.type === "arrow" ? ORG_EDITOR_ARROW_ANCHOR_IDS : ORG_EDITOR_RECT_ANCHOR_IDS;
        const anchors = anchorIds.flatMap((anchorId) => {
          const anchorPoint = getOrgEditorCanvasElementAnchorPoint(element, anchorId);
          return anchorPoint
            ? [
                {
                  point: anchorPoint,
                  ref: {
                    anchorId,
                    owner: { elementId: element.id, type: "element" as const },
                  },
                },
              ]
            : [];
        });
        if (anchors.length === 0) continue;
        const elementOrder = canvasElementOrderById.get(element.id) ?? 0;
        targets.push({
          anchors,
          bounds:
            element.type === "arrow"
              ? getOrgEditorCanvasElementBounds(element)
              : {
                  height: element.height,
                  width: element.width,
                  x: element.x,
                  y: element.y,
                },
          containsPointer: isPointInsideCanvasElement(point, element),
          distance: Math.min(
            ...anchors.map((candidate) =>
              Math.hypot(candidate.point.x - point.x, candidate.point.y - point.y),
            ),
          ),
          ownerKey: `element:${element.id}`,
          priority: (element.layer === "aboveUnits" ? 400 : 100) + elementOrder / 10_000,
          rotation: element.type === "arrow" ? 0 : element.rotation,
        });
      }
      const target =
        targets
          .filter((candidate) => candidate.containsPointer)
          .sort((first, second) => second.priority - first.priority)[0] ??
        targets
          .filter((candidate) => candidate.distance <= radius)
          .sort(
            (first, second) => first.distance - second.distance || second.priority - first.priority,
          )[0];
      if (!target) return null;
      const nearest =
        target.anchors
          .map((candidate) => ({
            ...candidate,
            distance: Math.hypot(candidate.point.x - point.x, candidate.point.y - point.y),
          }))
          .filter((candidate) => candidate.distance <= radius)
          .sort((first, second) => first.distance - second.distance)[0] ?? null;
      return {
        anchors: target.anchors,
        bounds: target.bounds,
        nearest,
        ownerKey: target.ownerKey,
        rotation: target.rotation,
      } satisfies OrgEditorAnchorTarget;
    },
    [
      canvasElementOrderById,
      canvasElementSpatialIndex,
      unitSpatialIndex,
      withUnitPreviewPosition,
      renderViewportRef,
    ],
  );
  const getNearestCanvasAnchor = useCallback(
    (point: CanvasPoint, sourceElementId?: OrgEditorCanvasElementId) =>
      getCanvasAnchorTarget(point, sourceElementId)?.nearest ?? null,
    [getCanvasAnchorTarget],
  );

  const visibleUnits = useMemo(() => {
    const nextVisibleUnits = [...visibleUnitQuery.items];
    const queriedUnitIds = new Set(nextVisibleUnits.map((unit) => unit.id));

    for (const unitId of pinnedVisibleUnitIds) {
      const unit = unitById.get(unitId);
      if (unit && !queriedUnitIds.has(unitId)) nextVisibleUnits.push(unit);
    }

    return nextVisibleUnits.map(withUnitPreviewPosition);
  }, [pinnedVisibleUnitIds, unitById, visibleUnitQuery.items, withUnitPreviewPosition]);

  const connectionEntries = useMemo(() => {
    void unitGeometryRevision;
    const entries: OrgEditorConnectionEntry[] = [];

    for (const unit of displayUnits) {
      if (!unit.parentId) continue;

      const parentUnit = unitById.get(unit.parentId);
      if (!parentUnit) continue;

      const parentBounds = getOrgEditorUnitBounds(parentUnit);
      const unitBounds = getOrgEditorUnitBounds(unit);
      entries.push({
        bounds: {
          height:
            Math.max(parentBounds.y + parentBounds.height, unitBounds.y + unitBounds.height) -
            Math.min(parentBounds.y, unitBounds.y),
          width:
            Math.max(parentBounds.x + parentBounds.width, unitBounds.x + unitBounds.width) -
            Math.min(parentBounds.x, unitBounds.x),
          x: Math.min(parentBounds.x, unitBounds.x),
          y: Math.min(parentBounds.y, unitBounds.y),
        },
        parentUnit,
        unit,
      });
    }

    return entries;
  }, [displayUnits, unitById, unitGeometryRevision]);
  const connectionSpatialIndex = useMemo(
    () =>
      createSpatialIndex(connectionEntries, (entry) => entry.bounds, ORG_EDITOR_SPATIAL_CELL_SIZE),
    [connectionEntries],
  );
  const visibleConnectionQuery = useMemo(
    () => connectionSpatialIndex.query(visibleWorldRect),
    [connectionSpatialIndex, visibleWorldRect],
  );
  const dragConnectionEntries = useMemo(() => {
    if (dragState?.type !== "unit") return [];

    const movingUnitIds = new Set(dragState.selectedUnitIds);
    return connectionEntries.filter(
      (entry) => movingUnitIds.has(entry.unit.id) || movingUnitIds.has(entry.parentUnit.id),
    );
  }, [connectionEntries, dragState]);

  const visibleConnectionUnits = useMemo(() => {
    const entriesByUnitId = new Map<OrgEditorUnitId, OrgEditorConnectionEntry>();

    for (const entry of visibleConnectionQuery.items) entriesByUnitId.set(entry.unit.id, entry);
    for (const entry of dragConnectionEntries) entriesByUnitId.set(entry.unit.id, entry);

    return [...entriesByUnitId.values()].map((entry) => ({
      parentUnit: withUnitPreviewPosition(entry.parentUnit),
      unit: withUnitPreviewPosition(entry.unit),
    }));
  }, [dragConnectionEntries, visibleConnectionQuery.items, withUnitPreviewPosition]);

  const distributionConnections = useMemo(() => {
    const selectedItems = selectionPreview ?? editor.selectedItems;
    const selectedItem = getEditorDistributionSelection(selectedItems, distributionModeUnitIdSet);
    if (!selectedItem) return [];
    if (
      !distributionUnitIdsByEmployeeId.get(selectedItem.employeeId)?.includes(selectedItem.unitId)
    ) {
      return [];
    }

    const sourceUnit = unitById.get(selectedItem.unitId);
    if (!sourceUnit) return [];
    const sourcePlacement = getEditorDistributionPlacement({
      groupByTag: viewSettings.groupByTag,
      employeeById,
      employeeId: selectedItem.employeeId,
      unit: withUnitPreviewPosition(sourceUnit),
    });

    return getEditorEmployeeOtherUnitIds(
      distributionUnitIdsByEmployeeId,
      selectedItem.employeeId,
      selectedItem.unitId,
    ).flatMap((targetUnitId) => {
      const targetUnit = unitById.get(targetUnitId);
      if (!targetUnit) return [];
      const targetPlacement = getEditorDistributionPlacement({
        groupByTag: viewSettings.groupByTag,
        employeeById,
        employeeId: selectedItem.employeeId,
        unit: withUnitPreviewPosition(targetUnit),
      });
      const connection = createEditorDistributionConnection({
        source: sourcePlacement.bounds,
        target: targetPlacement.bounds,
        targetHiddenByCollapse: targetPlacement.hiddenByCollapse,
      });
      if (!editorDistributionConnectionIntersectsRect(connection, visibleWorldRect)) return [];
      return [{ ...connection, targetUnitId }];
    });
  }, [
    viewSettings.groupByTag,
    distributionModeUnitIdSet,
    distributionUnitIdsByEmployeeId,
    editor.selectedItems,
    employeeById,
    selectionPreview,
    unitById,
    visibleWorldRect,
    withUnitPreviewPosition,
  ]);

  const getConnectionDropTarget = useCallback(
    (unitId: OrgEditorUnitId, point: CanvasPoint) => {
      const forbiddenUnitIds = new Set(getOrgEditorUnitDescendantIds(editor.units, unitId));

      return (
        [...visibleUnits]
          .reverse()
          .find(
            (unit) =>
              !forbiddenUnitIds.has(unit.id) &&
              isPointInsideRect(point, getOrgEditorUnitBounds(unit)),
          ) ?? null
      );
    },
    [editor.units, visibleUnits],
  );

  const getEmployeeDropTarget = useCallback(
    (point: CanvasPoint, excludedUnitIds?: ReadonlySet<OrgEditorUnitId>) => {
      const unit = [...visibleUnits]
        .reverse()
        .find(
          (unit) =>
            !excludedUnitIds?.has(unit.id) &&
            unit.liveFilter === null &&
            isPointInsideRect(point, getOrgEditorUnitBounds(unit)),
        );
      if (!unit) return null;
      return unit;
    },
    [visibleUnits],
  );

  const getStaffingSlotDropTarget = useCallback(
    (point: CanvasPoint) =>
      [...visibleUnits]
        .reverse()
        .find((unit) => isPointInsideRect(point, getOrgEditorUnitBounds(unit))) ?? null,
    [visibleUnits],
  );

  const getUnitsInsideCanvasRect = useCallback(
    (firstPoint: CanvasPoint, secondPoint: CanvasPoint) => {
      const selectedItems: OrgEditorSelectedItem[] = [];
      const canvasRect = {
        height: Math.abs(secondPoint.y - firstPoint.y),
        width: Math.abs(secondPoint.x - firstPoint.x),
        x: Math.min(firstPoint.x, secondPoint.x),
        y: Math.min(firstPoint.y, secondPoint.y),
      };

      for (const unit of unitSpatialIndex.query(canvasRect).items) {
        selectedItems.push({ type: "unit", unitId: unit.id });
      }
      for (const element of canvasElementSpatialIndex.query(canvasRect).items) {
        selectedItems.push({ elementId: element.id, type: "element" });
      }

      return selectedItems;
    },
    [canvasElementSpatialIndex, unitSpatialIndex],
  );

  return {
    visibleUnitQuery,
    resolvedCanvasElementById,
    visibleCanvasElementQuery,
    visibleCanvasElements,
    selectedCanvasElementBounds,
    getCanvasAnchorTarget,
    getNearestCanvasAnchor,
    visibleUnits,
    visibleConnectionUnits,
    distributionConnections,
    getConnectionDropTarget,
    getEmployeeDropTarget,
    getStaffingSlotDropTarget,
    getUnitsInsideCanvasRect,
  };
}
export type SceneQueries = ReturnType<typeof useEditorSceneQueries>;
