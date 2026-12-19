import type { RefObject } from "react";
import { useEffect, useRef } from "react";
import { useAccess } from "@/components/use-access";
import {
  readEditorClipboardMarker,
  resolveEditorClipboardPasteSource,
  setEditorClipboardMarker,
  writeEditorClipboardMarker,
} from "@/lib/editor-clipboard";
import type { useOrgStore } from "@/stores/org-store-context";
import type { DragState } from "./gestures";
import type { OrgEditorContextMenu } from "./menu-state";
import type { CanvasPoint } from "./primitives";

export function useEditorKeyboard({
  store,
  canEditLayout,
  contextMenu,
  dragStateRef,
  getCanvasCenterPoint,
  insertCanvasImageFile,
}: {
  store: ReturnType<typeof useOrgStore>;
  canEditLayout: boolean;
  contextMenu: OrgEditorContextMenu | null;
  dragStateRef: RefObject<DragState | null>;
  getCanvasCenterPoint: () => CanvasPoint;
  insertCanvasImageFile: (file: Blob) => Promise<boolean>;
}) {
  const { can } = useAccess();
  const editor = store.orgEditor;
  const pasteFallbackTimeoutsRef = useRef<Map<number, number>>(new Map());
  const pasteRequestSequenceRef = useRef(0);
  const pendingPasteRequestIdsRef = useRef<number[]>([]);
  const lastPasteFallbackAtRef = useRef(0);
  const pendingKeyboardCopyTokenRef = useRef<string | null>(null);
  useEffect(
    () => () => {
      for (const timeoutId of pasteFallbackTimeoutsRef.current.values()) {
        window.clearTimeout(timeoutId);
      }
      pasteFallbackTimeoutsRef.current.clear();
      pendingPasteRequestIdsRef.current = [];
      lastPasteFallbackAtRef.current = 0;
      pendingKeyboardCopyTokenRef.current = null;
    },
    [],
  );
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, [contenteditable=true]")) {
        return;
      }

      const key = event.key.toLocaleLowerCase();

      if (event.key === "Escape") {
        if (
          event.defaultPrevented ||
          contextMenu ||
          dragStateRef.current ||
          editor.selectedElementIds.size === 0
        ) {
          return;
        }
        event.preventDefault();
        editor.clearSelection();
        return;
      }

      if ((event.metaKey || event.ctrlKey) && key === "z") {
        if (!canEditLayout) return;
        event.preventDefault();
        if (event.shiftKey) {
          editor.redo();
        } else {
          editor.undo();
        }
        return;
      }

      if ((event.metaKey || event.ctrlKey) && key === "y") {
        if (!canEditLayout) return;
        event.preventDefault();
        editor.redo();
        return;
      }

      if ((event.metaKey || event.ctrlKey) && key === "a") {
        event.preventDefault();
        editor.selectAllCanvasItems();
        return;
      }

      if ((event.metaKey || event.ctrlKey) && key === "c") {
        const clipboard = editor.copySelected();
        pendingKeyboardCopyTokenRef.current = clipboard?.token ?? null;
        if (clipboard) void writeEditorClipboardMarker(clipboard.token);
        const pendingToken = clipboard?.token ?? null;
        window.setTimeout(() => {
          if (pendingKeyboardCopyTokenRef.current === pendingToken) {
            pendingKeyboardCopyTokenRef.current = null;
          }
        }, 0);
        return;
      }

      if ((event.metaKey || event.ctrlKey) && key === "v" && canEditLayout && editor.canPaste) {
        const requestId = pasteRequestSequenceRef.current + 1;
        pasteRequestSequenceRef.current = requestId;
        pendingPasteRequestIdsRef.current.push(requestId);
        lastPasteFallbackAtRef.current = 0;
        const timeoutId = window.setTimeout(() => {
          pasteFallbackTimeoutsRef.current.delete(requestId);
          if (!pendingPasteRequestIdsRef.current.includes(requestId)) return;
          pendingPasteRequestIdsRef.current = pendingPasteRequestIdsRef.current.filter(
            (pendingId) => pendingId !== requestId,
          );
          lastPasteFallbackAtRef.current = Date.now();
          editor.pasteAt(getCanvasCenterPoint());
        }, 100);
        pasteFallbackTimeoutsRef.current.set(requestId, timeoutId);
        return;
      }

      if ((event.metaKey || event.ctrlKey) && key === "d") {
        if (!canEditLayout) return;
        event.preventDefault();
        editor.duplicateSelectedCanvasElements();
        return;
      }

      if (event.key === "Backspace" || event.key === "Delete") {
        const permitted = editor.selectedItems.every((item) => {
          if (item.type === "element") return canEditLayout;
          if (item.type === "unit") return can("unit.delete", { unitId: item.unitId });
          if (item.type === "employee") {
            return can("employee.assignments.update", { unitId: item.unitId });
          }
          return can("staffingSlot.delete", { unitId: item.unitId });
        });
        if (!permitted) return;
        event.preventDefault();
        store.deleteEditorSelection();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [can, canEditLayout, contextMenu, dragStateRef, editor, getCanvasCenterPoint, store]);

  useEffect(() => {
    const handleCopy = (event: ClipboardEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, [contenteditable=true]")) {
        return;
      }
      const pendingToken = pendingKeyboardCopyTokenRef.current;
      const clipboard =
        pendingToken && editor.clipboard?.token === pendingToken
          ? editor.clipboard
          : editor.copySelected();
      pendingKeyboardCopyTokenRef.current = null;
      if (!clipboard) return;

      if (event.clipboardData) {
        try {
          setEditorClipboardMarker(event.clipboardData, clipboard.token);
          event.preventDefault();
          return;
        } catch {
          // A restricted clipboard falls back to the async API without affecting internal copy.
        }
      }
      void writeEditorClipboardMarker(clipboard.token);
    };
    window.addEventListener("copy", handleCopy);
    return () => window.removeEventListener("copy", handleCopy);
  }, [editor]);

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, [contenteditable=true]")) {
        return;
      }
      if (!event.clipboardData) {
        if (Date.now() - lastPasteFallbackAtRef.current < 250) event.preventDefault();
        return;
      }
      const requestId = pendingPasteRequestIdsRef.current.shift();
      const hadPendingKeyboardPaste = requestId !== undefined;
      if (requestId !== undefined) {
        const timeoutId = pasteFallbackTimeoutsRef.current.get(requestId);
        if (timeoutId !== undefined) window.clearTimeout(timeoutId);
        pasteFallbackTimeoutsRef.current.delete(requestId);
      }
      if (!hadPendingKeyboardPaste && Date.now() - lastPasteFallbackAtRef.current < 250) {
        event.preventDefault();
        return;
      }
      lastPasteFallbackAtRef.current = 0;
      const imageFile = [...event.clipboardData.items]
        .find((item) => item.kind === "file" && item.type.startsWith("image/"))
        ?.getAsFile();
      const pasteSource = resolveEditorClipboardPasteSource({
        currentToken: editor.clipboard?.token ?? null,
        hasImage: Boolean(imageFile),
        markerToken: readEditorClipboardMarker(event.clipboardData),
      });
      event.preventDefault();
      if (pasteSource === "structure") {
        if (canEditLayout && editor.canPaste) editor.pasteAt(getCanvasCenterPoint());
        return;
      }
      if (pasteSource === "image" && imageFile) {
        void insertCanvasImageFile(imageFile);
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [canEditLayout, editor, getCanvasCenterPoint, insertCanvasImageFile]);
}
