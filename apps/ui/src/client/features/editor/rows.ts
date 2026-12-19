import type {
  EmployeeId,
  OrgEditorCanvasViewport,
  OrgEditorSelectedItem,
  OrgEditorStaffingSlotId,
  OrgEditorUnit,
  OrgEditorUnitId,
} from "@org-tools/types";
import type { RefObject } from "react";
import { useAccess } from "@/components/use-access";
import { createOrgEditorSelectedItemKey, getOrgEditorVisibleEmployeeIds } from "@/lib/org-editor";
import {
  cloneOrgEditorCanvasElement,
  getOrgEditorCanvasElementsBounds,
} from "@/lib/org-editor-canvas";
import { getUnitPointerSelectionIntent } from "@/lib/org-editor-interaction";
import type { OrgEditorStore } from "@/stores/org-editor-store";
import type { EditorDisplay } from "./display";
import { type DragState, getPointerScreenPoint, selectionModeFromEvent } from "./gestures";
import type { OrgEditorContextMenu } from "./menu-state";
import type { CanvasPoint, ScreenPoint } from "./primitives";
import type { SceneQueries } from "./queries";

export function useEditorRows({
  editor,
  lastEmployeeSelectionRef,
  canEditLayout,
  employeeById,
  screenToCanvasPoint,
  setActiveDragState,
  setContextMenu,
  resolvedCanvasElementById,
  renderViewportRef,
  selectedItemKeySet,
  startCanvasArrowGesture,
}: {
  editor: OrgEditorStore;
  lastEmployeeSelectionRef: RefObject<{ employeeId: EmployeeId; unitId: OrgEditorUnitId } | null>;
  canEditLayout: boolean;
  employeeById: EditorDisplay["employeeById"];
  screenToCanvasPoint: (point: ScreenPoint) => CanvasPoint;
  setActiveDragState: (drag: DragState | null) => void;
  setContextMenu: (menu: OrgEditorContextMenu | null) => void;
  resolvedCanvasElementById: SceneQueries["resolvedCanvasElementById"];
  renderViewportRef: RefObject<OrgEditorCanvasViewport>;
  selectedItemKeySet: ReadonlySet<string>;
  startCanvasArrowGesture: (event: React.PointerEvent<Element>) => boolean;
}) {
  const { can } = useAccess();
  const selectedUnitIds = editor.selectedUnitIds;
  const viewSettings = editor.settings;
  const handleUnitPointerDown = (
    event: React.PointerEvent<HTMLFieldSetElement>,
    unit: OrgEditorUnit,
  ) => {
    if (event.button !== 0) return;
    if (startCanvasArrowGesture(event)) return;
    event.preventDefault();
    event.stopPropagation();

    const item = { type: "unit", unitId: unit.id } satisfies OrgEditorSelectedItem;
    const mode = selectionModeFromEvent(event);
    const selectionIntent = getUnitPointerSelectionIntent({
      clickedUnitId: unit.id,
      selectedUnitIds,
      toggle: mode === "toggle",
    });
    const selectedUnitIdsForDrag = selectionIntent.dragUnitIds;
    const screenPoint = getPointerScreenPoint(event.nativeEvent);

    if (!selectionIntent.preserveForPotentialGroupDrag) editor.selectItem(item, mode);
    if (!canEditLayout) return;
    const mixedElementIds = [...editor.selectedElementIds];
    if (mixedElementIds.length > 0 && editor.selectedUnitIds.has(unit.id)) {
      const sourceElements = mixedElementIds.flatMap((elementId) => {
        const resolved = resolvedCanvasElementById.get(elementId)?.element;
        return resolved ? [cloneOrgEditorCanvasElement(resolved)] : [];
      });
      const sourceBounds = getOrgEditorCanvasElementsBounds(sourceElements);
      if (sourceBounds) {
        setActiveDragState({
          currentScreenPoint: screenPoint,
          elementIds: mixedElementIds,
          handle: { type: "move" },
          preserveAspectRatio: event.shiftKey,
          selectOnClick: selectionIntent.preserveForPotentialGroupDrag ? item : null,
          sourceBounds,
          sourceElements,
          startCanvasPoint: screenToCanvasPoint(screenPoint),
          startScreenPoint: screenPoint,
          startUnitPositions: editor.units
            .filter((currentUnit) => editor.selectedUnitIds.has(currentUnit.id))
            .map((currentUnit) => ({
              unitId: currentUnit.id,
              x: currentUnit.x,
              y: currentUnit.y,
            })),
          startViewport: { ...renderViewportRef.current },
          type: "canvasElement",
        });
        return;
      }
    }
    setActiveDragState({
      historySnapshot: editor.createCommandSnapshot(),
      selectOnClick: selectionIntent.preserveForPotentialGroupDrag ? item : null,
      selectedUnitIds: selectedUnitIdsForDrag,
      currentScreenPoint: screenPoint,
      startCanvasPoint: screenToCanvasPoint(screenPoint),
      startUnitPositions: editor.units
        .filter((currentUnit) => selectedUnitIdsForDrag.includes(currentUnit.id))
        .map((currentUnit) => ({
          unitId: currentUnit.id,
          x: currentUnit.x,
          y: currentUnit.y,
        })),
      startScreenPoint: screenPoint,
      startViewport: { ...renderViewportRef.current },
      type: "unit",
    });
  };

  const handleUnitDoubleClick = (
    event: React.MouseEvent<HTMLFieldSetElement>,
    unit: OrgEditorUnit,
  ) => {
    if (!canEditLayout) return;
    const target = event.target;

    if (
      target instanceof Element &&
      target.closest("button,input,textarea,select,a,[contenteditable='true']")
    ) {
      return;
    }

    if (!selectedUnitIds.has(unit.id)) return;

    event.preventDefault();
    event.stopPropagation();
    editor.setUnitsCollapsed([unit.id], !unit.collapsed);
  };

  const handleConnectionPointerDown = (
    event: React.PointerEvent<HTMLButtonElement>,
    unit: OrgEditorUnit,
  ) => {
    if (!canEditLayout || event.button !== 0) return;
    if (startCanvasArrowGesture(event)) return;
    event.preventDefault();
    event.stopPropagation();

    const screenPoint = getPointerScreenPoint(event.nativeEvent);

    editor.setSelectedItems([{ type: "unit", unitId: unit.id }]);
    setActiveDragState({
      currentScreenPoint: screenPoint,
      startScreenPoint: screenPoint,
      startViewport: { ...renderViewportRef.current },
      type: "connection",
      unitId: unit.id,
    });
  };

  const handleUnitContextMenu = (
    event: React.MouseEvent<HTMLFieldSetElement>,
    unit: OrgEditorUnit,
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const unitIsSelected = selectedUnitIds.has(unit.id);
    const hasOnlyUnitSelection =
      editor.selectedItems.length > 0 &&
      editor.selectedItems.every((selectedItem) => selectedItem.type === "unit");
    const unitIds = unitIsSelected && hasOnlyUnitSelection ? [...selectedUnitIds] : [unit.id];

    if (!unitIsSelected || !hasOnlyUnitSelection) {
      editor.setSelectedItems([{ type: "unit", unitId: unit.id }]);
    }

    const screenPoint = { x: event.clientX, y: event.clientY };

    setContextMenu({
      anchorUnitId: unit.id,
      canvasPoint: screenToCanvasPoint(screenPoint),
      screenPoint,
      type: "units",
      unitIds,
    });
  };

  const getNextEmployeeSelection = (
    event: React.PointerEvent<HTMLButtonElement>,
    unit: OrgEditorUnit,
    employeeId: EmployeeId,
  ) => {
    const item = {
      employeeId,
      type: "employee",
      unitId: unit.id,
    } satisfies OrgEditorSelectedItem;

    if (event.shiftKey) {
      const visibleEmployeeIds = getOrgEditorVisibleEmployeeIds(
        unit,
        employeeById,
        viewSettings.groupByTag,
      );
      const sameUnitAnchor =
        lastEmployeeSelectionRef.current?.unitId === unit.id
          ? lastEmployeeSelectionRef.current.employeeId
          : null;
      const selectedSameUnitEmployeeId = editor.selectedItems.find(
        (selectedItem): selectedItem is Extract<OrgEditorSelectedItem, { type: "employee" }> =>
          selectedItem.type === "employee" && selectedItem.unitId === unit.id,
      )?.employeeId;
      const anchorEmployeeId = sameUnitAnchor ?? selectedSameUnitEmployeeId ?? employeeId;
      const anchorIndex = visibleEmployeeIds.indexOf(anchorEmployeeId);
      const employeeIndex = visibleEmployeeIds.indexOf(employeeId);
      const rangeEmployeeIds =
        anchorIndex >= 0 && employeeIndex >= 0
          ? visibleEmployeeIds.slice(
              Math.min(anchorIndex, employeeIndex),
              Math.max(anchorIndex, employeeIndex) + 1,
            )
          : [employeeId];
      const rangeItems = rangeEmployeeIds.map((rangeEmployeeId) => ({
        employeeId: rangeEmployeeId,
        type: "employee" as const,
        unitId: unit.id,
      }));

      if (event.metaKey || event.ctrlKey) {
        return [...editor.selectedItems, ...rangeItems];
      }

      return rangeItems;
    }

    const itemKey = createOrgEditorSelectedItemKey(item);

    lastEmployeeSelectionRef.current = { employeeId, unitId: unit.id };

    if (event.metaKey || event.ctrlKey) {
      const existingItems = editor.selectedItems.filter(
        (selectedItem) => createOrgEditorSelectedItemKey(selectedItem) !== itemKey,
      );

      return existingItems.length === editor.selectedItems.length
        ? [...existingItems, item]
        : existingItems;
    }

    return [item];
  };

  const handleEmployeePointerDown = (
    event: React.PointerEvent<HTMLButtonElement>,
    unit: OrgEditorUnit,
    employeeId: EmployeeId,
  ) => {
    if (event.button !== 0) return;
    if (startCanvasArrowGesture(event)) return;
    event.preventDefault();
    event.stopPropagation();
    if (unit.liveFilter !== null) {
      editor.setSelectedItems([{ employeeId, type: "employee", unitId: unit.id }]);
      return;
    }

    const item = {
      employeeId,
      type: "employee",
      unitId: unit.id,
    } satisfies OrgEditorSelectedItem;
    const hasOnlyEmployeeSelection =
      editor.selectedItems.length > 0 &&
      editor.selectedItems.every((selectedItem) => selectedItem.type === "employee");
    const shouldKeepCurrentSelectionForDrag =
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      hasOnlyEmployeeSelection &&
      selectedItemKeySet.has(createOrgEditorSelectedItemKey(item));
    const selectedItems = shouldKeepCurrentSelectionForDrag
      ? editor.selectedItems
      : getNextEmployeeSelection(event, unit, employeeId);
    const selectedItemsForDrag = selectedItems.filter(
      (selectedItem) =>
        selectedItem.type === "employee" &&
        editor.units.find((candidateUnit) => candidateUnit.id === selectedItem.unitId)
          ?.liveFilter === null,
    );
    const screenPoint = getPointerScreenPoint(event.nativeEvent);

    editor.setSelectedItems(selectedItemsForDrag);
    if (!can("employee.assignments.update", { unitId: unit.id })) return;
    setActiveDragState({
      currentScreenPoint: screenPoint,
      selectedItems: selectedItemsForDrag,
      startCanvasPoint: screenToCanvasPoint(screenPoint),
      startScreenPoint: screenPoint,
      startViewport: { ...renderViewportRef.current },
      type: "employee",
    });
  };

  const handleEmployeeContextMenu = (
    event: React.MouseEvent<HTMLButtonElement>,
    unit: OrgEditorUnit,
    employeeId: EmployeeId,
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const item = {
      employeeId,
      type: "employee",
      unitId: unit.id,
    } satisfies OrgEditorSelectedItem;
    const itemKey = createOrgEditorSelectedItemKey(item);
    const hasOnlyEmployeeSelection =
      editor.selectedItems.length > 0 &&
      editor.selectedItems.every((selectedItem) => selectedItem.type === "employee");

    if (!selectedItemKeySet.has(itemKey) || !hasOnlyEmployeeSelection) {
      editor.setSelectedItems([item]);
    }

    const screenPoint = { x: event.clientX, y: event.clientY };

    setContextMenu({
      canvasPoint: screenToCanvasPoint(screenPoint),
      employeeId,
      screenPoint,
      type: "employees",
      unitId: unit.id,
    });
  };

  const handleStaffingSlotPointerDown = (
    event: React.PointerEvent<HTMLButtonElement>,
    unit: OrgEditorUnit,
    staffingSlotId: OrgEditorStaffingSlotId,
  ) => {
    if (event.button !== 0) return;
    if (startCanvasArrowGesture(event)) return;
    event.preventDefault();
    event.stopPropagation();
    const item = { staffingSlotId, type: "staffingSlot", unitId: unit.id } as const;
    const hasOnlyStaffingSlotSelection =
      editor.selectedItems.length > 0 &&
      editor.selectedItems.every((selectedItem) => selectedItem.type === "staffingSlot");
    const itemSelected = selectedItemKeySet.has(createOrgEditorSelectedItemKey(item));
    const selectedItems =
      !event.metaKey && !event.ctrlKey && hasOnlyStaffingSlotSelection && itemSelected
        ? editor.selectedItems.filter(
            (
              selectedItem,
            ): selectedItem is Extract<OrgEditorSelectedItem, { type: "staffingSlot" }> =>
              selectedItem.type === "staffingSlot",
          )
        : event.metaKey || event.ctrlKey
          ? itemSelected
            ? editor.selectedItems.filter(
                (selectedItem) =>
                  createOrgEditorSelectedItemKey(selectedItem) !==
                  createOrgEditorSelectedItemKey(item),
              )
            : [...editor.selectedItems, item]
          : [item];
    const selectedSlots = selectedItems.filter(
      (selectedItem): selectedItem is Extract<OrgEditorSelectedItem, { type: "staffingSlot" }> =>
        selectedItem.type === "staffingSlot",
    );
    editor.setSelectedItems(selectedSlots);
    if (!can("staffingSlot.update", { slotId: staffingSlotId })) return;
    const screenPoint = getPointerScreenPoint(event.nativeEvent);
    setActiveDragState({
      currentScreenPoint: screenPoint,
      selectedItems: selectedSlots,
      startCanvasPoint: screenToCanvasPoint(screenPoint),
      startScreenPoint: screenPoint,
      startViewport: { ...renderViewportRef.current },
      type: "staffingSlot",
    });
  };

  const handleStaffingSlotContextMenu = (
    event: React.MouseEvent<HTMLButtonElement>,
    unit: OrgEditorUnit,
    staffingSlotId: OrgEditorStaffingSlotId,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const item = { staffingSlotId, type: "staffingSlot", unitId: unit.id } as const;
    if (!selectedItemKeySet.has(createOrgEditorSelectedItemKey(item))) {
      editor.setSelectedItems([item]);
    }
    setContextMenu({
      staffingSlotId,
      screenPoint: { x: event.clientX, y: event.clientY },
      type: "staffingSlot",
      unitId: unit.id,
    });
  };

  return {
    handleUnitPointerDown,
    handleUnitDoubleClick,
    handleConnectionPointerDown,
    handleUnitContextMenu,
    handleEmployeePointerDown,
    handleEmployeeContextMenu,
    handleStaffingSlotPointerDown,
    handleStaffingSlotContextMenu,
  };
}
