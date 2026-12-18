import type {
  Employee,
  EmployeeId,
  OrgEditorAnchorRef,
  OrgEditorCanvasElement,
  OrgEditorCanvasElementId,
  OrgEditorCanvasViewport,
  OrgEditorSelectedItem,
  OrgEditorUnitId,
} from "@org-tools/types";
import type { OrgEditorCanvasElementHandle } from "@/components/org-editor-canvas-element";
import { createOrgEditorSelectedItemKey, isPointInsideRect } from "@/lib/org-editor";
import {
  getOrgEditorCanvasElementBounds,
  getOrgEditorCanvasOppositeResizeAnchor,
  getOrgEditorCanvasResizeBounds,
  getOrgEditorCanvasRotationDelta,
  moveOrgEditorArrowEndpointPreservingShape,
  moveOrgEditorCanvasElement,
  type OrgEditorCanvasResizeHandle,
  resizeOrgEditorCanvasRectElement,
  rotateOrgEditorCanvasRectElementAroundCenter,
  transformOrgEditorCanvasElements,
} from "@/lib/org-editor-canvas";
import { orgEditorRichTextLayoutEngine } from "@/lib/org-editor-rich-text-layout";
import type { OrgEditorHistorySnapshot } from "@/stores/org-editor-store";
import type { CanvasPoint, CanvasRect, ScreenPoint } from "./primitives";

export type DragState =
  | {
      clearSelectionOnClick: boolean;
      startScreenPoint: ScreenPoint;
      startViewport: { scale: number; x: number; y: number };
      type: "pan";
    }
  | {
      currentScreenPoint: ScreenPoint;
      selectedItems: OrgEditorSelectedItem[];
      startCanvasPoint: CanvasPoint;
      startScreenPoint: ScreenPoint;
      startViewport: OrgEditorCanvasViewport;
      type: "employee";
    }
  | {
      currentScreenPoint: ScreenPoint;
      selectedItems: Array<Extract<OrgEditorSelectedItem, { type: "staffingSlot" }>>;
      startCanvasPoint: CanvasPoint;
      startScreenPoint: ScreenPoint;
      startViewport: OrgEditorCanvasViewport;
      type: "staffingSlot";
    }
  | {
      historySnapshot: OrgEditorHistorySnapshot;
      selectOnClick: OrgEditorSelectedItem | null;
      selectedUnitIds: OrgEditorUnitId[];
      startCanvasPoint: CanvasPoint;
      currentScreenPoint: ScreenPoint;
      startUnitPositions: Array<{ unitId: OrgEditorUnitId; x: number; y: number }>;
      startScreenPoint: ScreenPoint;
      startViewport: OrgEditorCanvasViewport;
      type: "unit";
    }
  | {
      currentScreenPoint: ScreenPoint;
      startScreenPoint: ScreenPoint;
      startViewport: OrgEditorCanvasViewport;
      unitId: OrgEditorUnitId;
      type: "connection";
    }
  | {
      currentScreenPoint: ScreenPoint;
      startCanvasPoint: CanvasPoint;
      startScreenPoint: ScreenPoint;
      startViewport: OrgEditorCanvasViewport;
      type: "select";
    }
  | {
      currentScreenPoint: ScreenPoint;
      draft: Extract<OrgEditorCanvasElement, { type: "arrow" }>;
      startCanvasPoint: CanvasPoint;
      startScreenPoint: ScreenPoint;
      startViewport: OrgEditorCanvasViewport;
      type: "canvasArrowCreate";
    }
  | {
      currentScreenPoint: ScreenPoint;
      elementIds: OrgEditorCanvasElementId[];
      handle: OrgEditorCanvasElementHandle | { type: "move" };
      preserveAspectRatio: boolean;
      selectOnClick: OrgEditorSelectedItem | null;
      sourceBounds: CanvasRect;
      sourceElements: OrgEditorCanvasElement[];
      startCanvasPoint: CanvasPoint;
      startScreenPoint: ScreenPoint;
      startUnitPositions: Array<{ unitId: OrgEditorUnitId; x: number; y: number }>;
      startViewport: OrgEditorCanvasViewport;
      type: "canvasElement";
    };

export const DRAG_START_THRESHOLD = 4;
export const getPointerScreenPoint = (
  event: Pick<PointerEvent, "clientX" | "clientY">,
): ScreenPoint => ({
  x: event.clientX,
  y: event.clientY,
});

export const getSelectionRect = (firstPoint: ScreenPoint, secondPoint: ScreenPoint) => ({
  height: Math.abs(secondPoint.y - firstPoint.y),
  width: Math.abs(secondPoint.x - firstPoint.x),
  x: Math.min(firstPoint.x, secondPoint.x),
  y: Math.min(firstPoint.y, secondPoint.y),
});

export const canvasRectsIntersect = (first: CanvasRect, second: CanvasRect) =>
  first.x <= second.x + second.width &&
  first.x + first.width >= second.x &&
  first.y <= second.y + second.height &&
  first.y + first.height >= second.y;

export const isPointInsideCanvasElement = (point: CanvasPoint, element: OrgEditorCanvasElement) => {
  if (element.type === "arrow") {
    return isPointInsideRect(point, getOrgEditorCanvasElementBounds(element));
  }
  const center = { x: element.x + element.width / 2, y: element.y + element.height / 2 };
  const radians = (-element.rotation * Math.PI) / 180;
  const deltaX = point.x - center.x;
  const deltaY = point.y - center.y;
  const localPoint = {
    x: center.x + deltaX * Math.cos(radians) - deltaY * Math.sin(radians),
    y: center.y + deltaX * Math.sin(radians) + deltaY * Math.cos(radians),
  };
  return isPointInsideRect(localPoint, {
    height: element.height,
    width: element.width,
    x: element.x,
    y: element.y,
  });
};

export const getCanvasElementDragPreview = (
  drag: Extract<DragState, { type: "canvasElement" }>,
  currentPoint: CanvasPoint,
) => {
  const delta = {
    x: currentPoint.x - drag.startCanvasPoint.x,
    y: currentPoint.y - drag.startCanvasPoint.y,
  };
  if (drag.handle.type === "move") {
    const movedElementIds = new Set(drag.elementIds);
    const movedUnitIds = new Set(drag.startUnitPositions.map((position) => position.unitId));
    return drag.sourceElements.map((element) =>
      moveOrgEditorCanvasElement(element, delta, (target) =>
        target.owner.type === "element"
          ? !movedElementIds.has(target.owner.elementId)
          : !movedUnitIds.has(target.owner.unitId),
      ),
    );
  }
  if (drag.handle.type === "attach") return drag.sourceElements;
  if (drag.handle.type === "arrowEndpoint" || drag.handle.type === "arrowControl") {
    const handle = drag.handle;
    return drag.sourceElements.map((element) => {
      if (element.type !== "arrow") return element;
      const endpoint = handle.endpoint;
      if (handle.type === "arrowEndpoint") {
        const moved = moveOrgEditorArrowEndpointPreservingShape(element, endpoint, {
          x: element[endpoint].x + delta.x,
          y: element[endpoint].y + delta.y,
        });
        return { ...moved, [endpoint]: { ...moved[endpoint], attachment: null } };
      }
      const controlKey = endpoint === "start" ? "startControl" : "endControl";
      return {
        ...element,
        [controlKey]: {
          x: element[controlKey].x + delta.x,
          y: element[controlKey].y + delta.y,
        },
      };
    });
  }
  if (drag.handle.type === "rotate") {
    const rotation = getOrgEditorCanvasRotationDelta(
      drag.sourceBounds,
      drag.startCanvasPoint,
      currentPoint,
    );
    const [singleElement] = drag.sourceElements;
    if (drag.sourceElements.length === 1 && singleElement && singleElement.type !== "arrow") {
      return [rotateOrgEditorCanvasRectElementAroundCenter(singleElement, rotation)];
    }
    return transformOrgEditorCanvasElements({
      elements: drag.sourceElements,
      rotation,
      sourceBounds: drag.sourceBounds,
      targetBounds: drag.sourceBounds,
    });
  }

  const anchorId = drag.handle.anchorId;
  const [singleElement] = drag.sourceElements;
  if (drag.sourceElements.length === 1 && singleElement && singleElement.type !== "arrow") {
    return [
      resizeOrgEditorCanvasRectElement(
        singleElement,
        anchorId,
        currentPoint,
        drag.preserveAspectRatio,
      ),
    ];
  }
  const targetBounds = getOrgEditorCanvasResizeBounds({
    handle: anchorId,
    pointer: currentPoint,
    sourceBounds: drag.sourceBounds,
  });
  return transformOrgEditorCanvasElements({
    elements: drag.sourceElements,
    sourceBounds: drag.sourceBounds,
    targetBounds,
  });
};

export const getOrgEditorEmployeeDragPreview = (
  dragState: DragState | null,
  employeeById: ReadonlyMap<EmployeeId, Employee>,
) => {
  if (dragState?.type !== "employee") return null;

  const dragDistance = Math.hypot(
    dragState.currentScreenPoint.x - dragState.startScreenPoint.x,
    dragState.currentScreenPoint.y - dragState.startScreenPoint.y,
  );

  if (dragDistance <= DRAG_START_THRESHOLD) return null;

  const seenItemKeys = new Set<string>();
  const employeeItems: Array<Extract<OrgEditorSelectedItem, { type: "employee" }>> = [];

  for (const item of dragState.selectedItems) {
    if (item.type !== "employee") continue;

    const itemKey = createOrgEditorSelectedItemKey(item);
    if (seenItemKeys.has(itemKey)) continue;

    seenItemKeys.add(itemKey);
    employeeItems.push(item);
  }

  const firstEmployeeItem = employeeItems[0];
  if (!firstEmployeeItem) return null;

  return {
    count: employeeItems.length,
    employee: employeeById.get(firstEmployeeItem.employeeId),
    point: dragState.currentScreenPoint,
  };
};

export const getOrgEditorEmployeeDragSourceUnitIds = (selectedItems: OrgEditorSelectedItem[]) => {
  const unitIds = new Set<OrgEditorUnitId>();

  for (const item of selectedItems) {
    if (item.type === "employee") {
      unitIds.add(item.unitId);
    }
  }

  return unitIds;
};

export const selectionModeFromEvent = (
  event: React.PointerEvent | React.MouseEvent,
): "replace" | "toggle" => (event.metaKey || event.ctrlKey ? "toggle" : "replace");

export const fitCanvasTextElementHeight = (
  element: OrgEditorCanvasElement,
  resizeHandle: OrgEditorCanvasResizeHandle | null = null,
): OrgEditorCanvasElement => {
  if (element.type !== "text" && element.type !== "sticker") return element;
  return orgEditorRichTextLayoutEngine.fit(
    element,
    resizeHandle ? getOrgEditorCanvasOppositeResizeAnchor(resizeHandle) : null,
  );
};

export type OrgEditorAnchorCandidate = {
  point: CanvasPoint;
  ref: OrgEditorAnchorRef;
};
