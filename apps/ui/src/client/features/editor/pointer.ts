import type {
  OrgEditorCanvasElementId,
  OrgEditorCanvasViewport,
  OrgEditorSelectedItem,
  OrgEditorUnit,
  OrgEditorUnitId,
} from "@org-tools/types";
import type { RefObject } from "react";
import { useEffect, useRef } from "react";
import type { OrgEditorCanvasTool } from "@/components/org-editor-canvas-toolbar";
import { useUiText } from "@/i18n/use-ui-text";
import { moveOrgEditorArrowEndpointPreservingShape } from "@/lib/org-editor-canvas";
import {
  getOrgEditorEdgePanVelocity,
  shouldClearOrgEditorSelectionAfterPan,
} from "@/lib/org-editor-interaction";
import type { OrgEditorStore } from "@/stores/org-editor-store";
import {
  DRAG_START_THRESHOLD,
  type DragState,
  fitCanvasTextElementHeight,
  getCanvasElementDragPreview,
  getOrgEditorEmployeeDragSourceUnitIds,
  getPointerScreenPoint,
  type OrgEditorAnchorCandidate,
} from "./gestures";
import type { CanvasPoint, ScreenPoint } from "./primitives";

const ORG_EDITOR_EDGE_PAN_SIZE = 64;
const ORG_EDITOR_EDGE_PAN_MAX_SPEED = 6;
type PointerBindings = {
  editor: OrgEditorStore;
  dragState: DragState | null;
  dragStateRef: RefObject<DragState | null>;
  canvasRef: RefObject<HTMLDivElement | null>;
  pendingViewportRef: RefObject<OrgEditorCanvasViewport | null>;
  renderViewportRef: RefObject<OrgEditorCanvasViewport>;
  edgePanFrameIdRef: RefObject<number | null>;
  screenToCanvasPoint: (point: ScreenPoint) => CanvasPoint;
  getNearestCanvasAnchor: (
    point: CanvasPoint,
    source?: OrgEditorCanvasElementId,
  ) => OrgEditorAnchorCandidate | null;
  getConnectionDropTarget: (id: OrgEditorUnitId, point: CanvasPoint) => OrgEditorUnit | null;
  getEmployeeDropTarget: (
    point: CanvasPoint,
    exclude?: ReadonlySet<OrgEditorUnitId>,
  ) => OrgEditorUnit | null;
  getStaffingSlotDropTarget: (point: CanvasPoint) => OrgEditorUnit | null;
  getUnitsInsideCanvasRect: (a: CanvasPoint, b: CanvasPoint) => OrgEditorSelectedItem[];
  clearUnitDragPreview: () => void;
  scheduleUnitDragPreview: (delta: CanvasPoint) => void;
  scheduleViewportPreview: (viewport: OrgEditorCanvasViewport) => void;
  commitViewport: (viewport: OrgEditorCanvasViewport) => void;
  scheduleActiveDragState: (drag: DragState) => void;
  setActiveDragState: (drag: DragState | null) => void;
  setActiveCanvasTool: (tool: OrgEditorCanvasTool) => void;
  setCanvasToolError: (error: string | null) => void;
  setTransientSelectionPreview: (items: OrgEditorSelectedItem[] | null) => void;
};
export function useEditorPointer({
  editor,
  dragState,
  dragStateRef,
  canvasRef,
  pendingViewportRef,
  renderViewportRef,
  edgePanFrameIdRef,
  screenToCanvasPoint,
  getNearestCanvasAnchor,
  getConnectionDropTarget,
  getEmployeeDropTarget,
  getStaffingSlotDropTarget,
  getUnitsInsideCanvasRect,
  clearUnitDragPreview,
  scheduleUnitDragPreview,
  scheduleViewportPreview,
  commitViewport,
  scheduleActiveDragState,
  setActiveDragState,
  setActiveCanvasTool,
  setCanvasToolError,
  setTransientSelectionPreview,
}: PointerBindings) {
  const t = useUiText();
  const getConnectionDropTargetRef = useRef(getConnectionDropTarget);
  const getEmployeeDropTargetRef = useRef(getEmployeeDropTarget);
  const getStaffingSlotDropTargetRef = useRef(getStaffingSlotDropTarget);
  const getUnitsInsideCanvasRectRef = useRef(getUnitsInsideCanvasRect);
  getConnectionDropTargetRef.current = getConnectionDropTarget;
  getEmployeeDropTargetRef.current = getEmployeeDropTarget;
  getStaffingSlotDropTargetRef.current = getStaffingSlotDropTarget;
  getUnitsInsideCanvasRectRef.current = getUnitsInsideCanvasRect;

  useEffect(() => {
    if (!dragState) return;

    const previousUserSelect = document.body.style.userSelect;

    document.body.style.userSelect = "none";

    return () => {
      document.body.style.userSelect = previousUserSelect;
    };
  }, [dragState]);

  useEffect(() => {
    const stopEdgePan = () => {
      if (edgePanFrameIdRef.current !== null) {
        window.cancelAnimationFrame(edgePanFrameIdRef.current);
        edgePanFrameIdRef.current = null;
      }
    };

    const updateDragPreview = (currentDragState: Exclude<DragState, { type: "pan" }>) => {
      if (currentDragState.type === "select") {
        setTransientSelectionPreview(
          getUnitsInsideCanvasRectRef.current(
            currentDragState.startCanvasPoint,
            screenToCanvasPoint(currentDragState.currentScreenPoint),
          ),
        );
        return;
      }
      if (currentDragState.type === "canvasElement") {
        if (currentDragState.handle.type === "move") {
          const currentCanvasPoint = screenToCanvasPoint(currentDragState.currentScreenPoint);
          scheduleUnitDragPreview({
            x: currentCanvasPoint.x - currentDragState.startCanvasPoint.x,
            y: currentCanvasPoint.y - currentDragState.startCanvasPoint.y,
          });
        }
        return;
      }
      if (currentDragState.type === "canvasArrowCreate") return;
      if (currentDragState.type !== "unit") return;
      const currentCanvasPoint = screenToCanvasPoint(currentDragState.currentScreenPoint);
      scheduleUnitDragPreview({
        x: currentCanvasPoint.x - currentDragState.startCanvasPoint.x,
        y: currentCanvasPoint.y - currentDragState.startCanvasPoint.y,
      });
    };

    const runEdgePanFrame = () => {
      edgePanFrameIdRef.current = null;
      const currentDragState = dragStateRef.current;
      if (!currentDragState || currentDragState.type === "pan") return;
      const dragDistance = Math.hypot(
        currentDragState.currentScreenPoint.x - currentDragState.startScreenPoint.x,
        currentDragState.currentScreenPoint.y - currentDragState.startScreenPoint.y,
      );
      const canvasBounds = canvasRef.current?.getBoundingClientRect();
      if (dragDistance <= DRAG_START_THRESHOLD || !canvasBounds) return;
      const velocity = getOrgEditorEdgePanVelocity(
        currentDragState.currentScreenPoint,
        canvasBounds,
        ORG_EDITOR_EDGE_PAN_SIZE,
        ORG_EDITOR_EDGE_PAN_MAX_SPEED,
      );
      if (velocity.x === 0 && velocity.y === 0) return;

      const currentViewport = pendingViewportRef.current ?? renderViewportRef.current;
      scheduleViewportPreview({
        ...currentViewport,
        x: currentViewport.x + velocity.x,
        y: currentViewport.y + velocity.y,
      });
      updateDragPreview(currentDragState);
      edgePanFrameIdRef.current = window.requestAnimationFrame(runEdgePanFrame);
    };

    const ensureEdgePan = () => {
      if (edgePanFrameIdRef.current === null) {
        edgePanFrameIdRef.current = window.requestAnimationFrame(runEdgePanFrame);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      const currentDragState = dragStateRef.current;
      if (!currentDragState) return;

      const currentScreenPoint = getPointerScreenPoint(event);

      if (currentDragState.type === "pan") {
        scheduleViewportPreview({
          ...currentDragState.startViewport,
          x:
            currentDragState.startViewport.x +
            currentScreenPoint.x -
            currentDragState.startScreenPoint.x,
          y:
            currentDragState.startViewport.y +
            currentScreenPoint.y -
            currentDragState.startScreenPoint.y,
        });
        return;
      }

      if (currentDragState.type === "select") {
        const nextDragState = { ...currentDragState, currentScreenPoint };
        scheduleActiveDragState(nextDragState);
        updateDragPreview(nextDragState);
        ensureEdgePan();
        return;
      }

      if (currentDragState.type === "employee" || currentDragState.type === "staffingSlot") {
        scheduleActiveDragState({ ...currentDragState, currentScreenPoint });
        ensureEdgePan();
        return;
      }

      if (currentDragState.type === "connection") {
        scheduleActiveDragState({ ...currentDragState, currentScreenPoint });
        ensureEdgePan();
        return;
      }

      const nextDragState =
        currentDragState.type === "canvasElement"
          ? { ...currentDragState, currentScreenPoint, preserveAspectRatio: event.shiftKey }
          : { ...currentDragState, currentScreenPoint };
      scheduleActiveDragState(nextDragState);
      updateDragPreview(nextDragState);
      ensureEdgePan();
    };

    const handlePointerUp = (event: PointerEvent) => {
      const currentDragState = dragStateRef.current;
      if (!currentDragState) return;
      stopEdgePan();

      const currentScreenPoint = getPointerScreenPoint(event);

      if (currentDragState.type === "pan") {
        commitViewport({
          ...currentDragState.startViewport,
          x:
            currentDragState.startViewport.x +
            currentScreenPoint.x -
            currentDragState.startScreenPoint.x,
          y:
            currentDragState.startViewport.y +
            currentScreenPoint.y -
            currentDragState.startScreenPoint.y,
        });
        if (
          shouldClearOrgEditorSelectionAfterPan({
            clearOnClick: currentDragState.clearSelectionOnClick,
            currentPoint: currentScreenPoint,
            dragThreshold: DRAG_START_THRESHOLD,
            startPoint: currentDragState.startScreenPoint,
          })
        ) {
          editor.clearSelection();
        }
      }

      if (currentDragState.type === "select") {
        editor.setSelectedItems(
          getUnitsInsideCanvasRectRef.current(
            currentDragState.startCanvasPoint,
            screenToCanvasPoint(currentScreenPoint),
          ),
        );
        setTransientSelectionPreview(null);
      }

      if (currentDragState.type === "canvasArrowCreate") {
        const currentCanvasPoint = screenToCanvasPoint(currentScreenPoint);
        const dragDistance = Math.hypot(
          currentScreenPoint.x - currentDragState.startScreenPoint.x,
          currentScreenPoint.y - currentDragState.startScreenPoint.y,
        );
        if (dragDistance > DRAG_START_THRESHOLD) {
          const candidate = getNearestCanvasAnchor(currentCanvasPoint, currentDragState.draft.id);
          const projected = moveOrgEditorArrowEndpointPreservingShape(
            currentDragState.draft,
            "end",
            candidate?.point ?? currentCanvasPoint,
          );
          editor.addCanvasElement({
            ...projected,
            end: {
              ...projected.end,
              attachment: candidate ? { offset: { x: 0, y: 0 }, target: candidate.ref } : null,
            },
          });
        }
        setActiveCanvasTool("select");
      }

      if (currentDragState.type === "canvasElement") {
        const dragDistance = Math.hypot(
          currentScreenPoint.x - currentDragState.startScreenPoint.x,
          currentScreenPoint.y - currentDragState.startScreenPoint.y,
        );
        const currentCanvasPoint = screenToCanvasPoint(currentScreenPoint);
        try {
          if (currentDragState.handle.type === "move") {
            if (dragDistance > DRAG_START_THRESHOLD) {
              editor.moveUnitsAndCanvasElementsFromPositions({
                delta: {
                  x: currentCanvasPoint.x - currentDragState.startCanvasPoint.x,
                  y: currentCanvasPoint.y - currentDragState.startCanvasPoint.y,
                },
                elementIds: currentDragState.elementIds,
                unitPositions: currentDragState.startUnitPositions,
              });
            } else if (currentDragState.selectOnClick) {
              editor.selectItem(currentDragState.selectOnClick, "replace");
            }
          } else if (currentDragState.handle.type === "attach") {
            const handle = currentDragState.handle;
            const candidate = getNearestCanvasAnchor(
              currentCanvasPoint,
              currentDragState.sourceElements[0]?.id,
            );
            if (candidate) {
              editor.updateCanvasElements(
                currentDragState.elementIds,
                (element) =>
                  element.type === "arrow"
                    ? element
                    : {
                        ...element,
                        attachment: {
                          offset: { x: 0, y: 0 },
                          sourceAnchorId: handle.anchorId,
                          target: candidate.ref,
                        },
                      },
                "Attach canvas element",
              );
            }
          } else {
            const currentCanvasElementDragState = {
              ...currentDragState,
              preserveAspectRatio: event.shiftKey,
            };
            let preview = getCanvasElementDragPreview(
              currentCanvasElementDragState,
              currentCanvasPoint,
            );
            if (currentDragState.handle.type === "arrowEndpoint") {
              const handle = currentDragState.handle;
              const candidate = getNearestCanvasAnchor(
                currentCanvasPoint,
                currentDragState.sourceElements[0]?.id,
              );
              preview = preview.map((element) => {
                if (element.type !== "arrow") return element;
                const source = currentDragState.sourceElements.find(
                  (candidateElement) => candidateElement.id === element.id,
                );
                const projected =
                  candidate && source?.type === "arrow"
                    ? moveOrgEditorArrowEndpointPreservingShape(
                        source,
                        handle.endpoint,
                        candidate.point,
                      )
                    : element;
                return {
                  ...projected,
                  [handle.endpoint]: {
                    ...projected[handle.endpoint],
                    attachment: candidate
                      ? { offset: { x: 0, y: 0 }, target: candidate.ref }
                      : null,
                  },
                };
              });
            }
            if (currentDragState.handle.type === "resize") {
              const resizeHandle = currentDragState.handle.anchorId;
              preview = preview.map((element) => fitCanvasTextElementHeight(element, resizeHandle));
            }
            const previewById = new Map(preview.map((element) => [element.id, element]));
            editor.updateCanvasElements(
              currentDragState.elementIds,
              (element) => previewById.get(element.id) ?? element,
              currentDragState.handle.type === "rotate"
                ? "Rotate canvas elements"
                : currentDragState.handle.type === "resize"
                  ? "Resize canvas elements"
                  : "Edit Arrow",
            );
          }
          setCanvasToolError(null);
        } catch {
          setCanvasToolError(t("Canvas attachments cannot form a cycle."));
        }
        clearUnitDragPreview();
      }

      if (currentDragState.type === "connection") {
        const startDistance = Math.hypot(
          currentScreenPoint.x - currentDragState.startScreenPoint.x,
          currentScreenPoint.y - currentDragState.startScreenPoint.y,
        );

        if (startDistance > DRAG_START_THRESHOLD) {
          const targetUnit = getConnectionDropTargetRef.current(
            currentDragState.unitId,
            screenToCanvasPoint(currentScreenPoint),
          );

          editor.setUnitParent(currentDragState.unitId, targetUnit?.id ?? null);
        }
      }

      if (currentDragState.type === "employee") {
        const startDistance = Math.hypot(
          currentScreenPoint.x - currentDragState.startScreenPoint.x,
          currentScreenPoint.y - currentDragState.startScreenPoint.y,
        );

        if (startDistance > DRAG_START_THRESHOLD) {
          const targetUnit = getEmployeeDropTargetRef.current(
            screenToCanvasPoint(currentScreenPoint),
            getOrgEditorEmployeeDragSourceUnitIds(currentDragState.selectedItems),
          );

          if (targetUnit) {
            editor.moveEmployeesToUnit(currentDragState.selectedItems, targetUnit.id);
          }
        }
      }

      if (currentDragState.type === "staffingSlot") {
        const startDistance = Math.hypot(
          currentScreenPoint.x - currentDragState.startScreenPoint.x,
          currentScreenPoint.y - currentDragState.startScreenPoint.y,
        );
        if (startDistance > DRAG_START_THRESHOLD) {
          const targetUnit = getStaffingSlotDropTargetRef.current(
            screenToCanvasPoint(currentScreenPoint),
          );
          if (targetUnit) {
            editor.moveStaffingSlotsToUnit(currentDragState.selectedItems, targetUnit.id);
          }
        }
      }

      if (currentDragState.type === "unit") {
        const startDistance = Math.hypot(
          currentScreenPoint.x - currentDragState.startScreenPoint.x,
          currentScreenPoint.y - currentDragState.startScreenPoint.y,
        );
        const currentCanvasPoint = screenToCanvasPoint(currentScreenPoint);
        const delta = {
          x: currentCanvasPoint.x - currentDragState.startCanvasPoint.x,
          y: currentCanvasPoint.y - currentDragState.startCanvasPoint.y,
        };

        clearUnitDragPreview();
        if (startDistance > DRAG_START_THRESHOLD) {
          editor.moveUnitsFromPositions(currentDragState.startUnitPositions, delta);
          editor.commitCommandFromSnapshot(currentDragState.historySnapshot, "Move Units");
          editor.setSelectedItems(
            currentDragState.selectedUnitIds.map((unitId) => ({ type: "unit", unitId })),
          );
        } else if (currentDragState.selectOnClick) {
          editor.selectItem(currentDragState.selectOnClick, "replace");
        }
      }

      if (currentDragState.type !== "pan") {
        commitViewport(pendingViewportRef.current ?? renderViewportRef.current);
      }

      setActiveDragState(null);
    };

    const handlePointerCancel = () => {
      const currentDragState = dragStateRef.current;
      if (!currentDragState) return;
      stopEdgePan();

      commitViewport(currentDragState.startViewport);
      if (currentDragState.type === "unit" || currentDragState.type === "canvasElement") {
        clearUnitDragPreview();
      }
      if (currentDragState.type === "select") setTransientSelectionPreview(null);
      setActiveDragState(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);

    return () => {
      stopEdgePan();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
    };
  }, [
    canvasRef,
    dragStateRef,
    edgePanFrameIdRef,
    pendingViewportRef,
    renderViewportRef,
    setActiveCanvasTool,
    setCanvasToolError,
    clearUnitDragPreview,
    commitViewport,
    editor,
    getNearestCanvasAnchor,
    scheduleUnitDragPreview,
    scheduleViewportPreview,
    screenToCanvasPoint,
    scheduleActiveDragState,
    setActiveDragState,
    setTransientSelectionPreview,
    t,
  ]);
}
