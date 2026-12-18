"use client";

import "@fontsource/bebas-neue/400.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/700.css";
import "@fontsource/lobster/400.css";
import "@fontsource/manrope/400.css";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/700.css";
import "@fontsource/montserrat/400.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/700.css";
import "@fontsource/nunito-sans/400.css";
import "@fontsource/nunito-sans/500.css";
import "@fontsource/nunito-sans/700.css";
import "@fontsource/open-sans/400.css";
import "@fontsource/open-sans/500.css";
import "@fontsource/open-sans/700.css";
import "@fontsource/pt-sans/400.css";
import "@fontsource/pt-sans/700.css";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/500.css";
import "@fontsource/source-sans-3/700.css";

import type {
  Employee,
  EmployeeId,
  EmployeeSearchDocument,
  EmployeeTag,
  OrgEditorAnchorRef,
  OrgEditorCanvasElement,
  OrgEditorCanvasElementId,
  OrgEditorCanvasViewport,
  OrgEditorEmployeePosition,
  OrgEditorInlineTypography,
  OrgEditorLayoutMode,
  OrgEditorSelectedItem,
  OrgEditorStaffingSlotId,
  OrgEditorUnit,
  OrgEditorUnitId,
} from "@org-tools/types";
import { observer } from "mobx-react-lite";
import {
  type CSSProperties,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  HiOutlineArrowDownTray,
  HiOutlineArrowsPointingIn,
  HiOutlineArrowsPointingOut,
  HiOutlineBuildingOffice2,
  HiOutlineClipboard,
  HiOutlineDocumentDuplicate,
  HiOutlineMagnifyingGlass,
  HiOutlineMinus,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineQueueList,
  HiOutlineTrash,
  HiOutlineUserGroup,
  HiOutlineUserMinus,
  HiOutlineUserPlus,
  HiOutlineViewfinderCircle,
} from "react-icons/hi2";
import {
  AddEmployeesDialog,
  type CanvasPoint,
  type CanvasRect,
  canvasRectsIntersect,
  canvasUiMetric,
  clamp,
  DRAG_START_THRESHOLD,
  type DragState,
  fitCanvasTextElementHeight,
  getCanvasElementDragPreview,
  getOrgEditorEmployeeDragPreview,
  getOrgEditorEmployeeDragSourceUnitIds,
  getPointerScreenPoint,
  getSelectionRect,
  isPointInsideCanvasElement,
  MemoizedOrgEditorNode,
  type OrgEditorAnchorCandidate,
  type OrgEditorConnectionEntry,
  OrgEditorConnectionsLayer,
  OrgEditorDistributionScopeSubmenu,
  OrgEditorEmployeeDragPreview,
  OrgEditorEmployeeTagSubmenu,
  OrgEditorFloatingMenu,
  OrgEditorLayoutDirection,
  OrgEditorMenuButton,
  OrgEditorSearchControl,
  type OrgEditorSearchResult,
  OrgEditorToolbarButton,
  type ScreenPoint,
  StaffingSlotDialog,
  type StaffingSlotDialogState,
  selectionModeFromEvent,
  useEditorPointer,
} from "@/client/features/editor";
import { EmployeeDialog } from "@/components/employee-dialog";
import { EmployeePlacementDialog } from "@/components/employee-placement-dialog";
import { useAppLocale } from "@/components/locale-provider";
import {
  type OrgEditorCanvasElementHandle,
  OrgEditorCanvasElementNode,
  OrgEditorCanvasGroupFrame,
  type OrgEditorCanvasTextDraft,
  type OrgEditorCanvasTextMutation,
} from "@/components/org-editor-canvas-element";
import {
  type OrgEditorCanvasTool,
  OrgEditorCanvasToolbar,
} from "@/components/org-editor-canvas-toolbar";
import { OrgEditorExportDialog } from "@/components/org-editor-export-dialog";
import { OrgEditorHistoryToolbar } from "@/components/org-editor-history-toolbar";
import { ORG_EDITOR_TOOLBAR_SURFACE_CLASS_NAME } from "@/components/org-editor-toolbar-style";
import { OrgEditorViewImageExportDialog } from "@/components/org-editor-view-image-export-dialog";
import { OrgViewToolbar } from "@/components/org-view-toolbar";
import { getSearchTokens, normalizeSearchValue } from "@/components/search-controls";
import { TopLevelEmptyState } from "@/components/source-empty-state";
import { Button } from "@/components/ui/button";
import { UnitDialog } from "@/components/unit-dialog";
import { UnitNoteDialog } from "@/components/unit-note-dialog";
import { useAccess } from "@/components/use-access";
import { useAppFormatter, useCountText, useUiText } from "@/i18n/use-ui-text";
import {
  readEditorClipboardMarker,
  resolveEditorClipboardPasteSource,
  setEditorClipboardMarker,
  writeEditorClipboardMarker,
} from "@/lib/editor-clipboard";
import {
  buildEditorEmployeeUnitIndex,
  buildEditorOrdinaryEmployeeUnitIndex,
  createEditorDistributionConnection,
  editorDistributionConnectionIntersectsRect,
  getEditorDistributionPlacement,
  getEditorDistributionSelection,
  getEditorEmployeeOtherUnitIds,
} from "@/lib/editor-distribution";
import {
  type EmployeeDisplayVisualLayout,
  layoutEmployeeDisplayRichLines,
  renderEmployeeDisplayRichLines,
} from "@/lib/employee-display";
import {
  employeeDisplayTextMeasureEngine,
  ensureEmployeeDisplayFontsReady,
  getEmployeeDisplayMeasurementRevision,
  getEmployeeDisplayUiFontFamily,
  subscribeEmployeeDisplayTextMeasurements,
} from "@/lib/employee-display-measure";
import {
  buildEmployeeUnitContextIndex,
  buildEmployeeUnitMembershipIndex,
  createOrgUnitContext,
} from "@/lib/employee-unit-contexts";
import { connectionCurve, rowSurface, sceneAnchor, sideAnchor } from "@/lib/modules/editor";
import type { OrgEditorSourceIndex } from "@/lib/org-editor";
import {
  buildOrgEditorUnitSummaryById,
  buildOrgEditorUnitTagSummary,
  buildViewDisplayUnits,
  createOrgEditorSelectedItemKey,
  findOrgEditorEmployeeRowIndex,
  getAdaptiveOrgEditorGridSize,
  getOrgEditorEmployeeBounds,
  getOrgEditorEmployeeRowHeightForDisplayLines,
  getOrgEditorEmployeeRowHeightForTagLabels,
  getOrgEditorEmployeeRowHeightForVisualLayout,
  getOrgEditorEmployeeRowLayout,
  getOrgEditorEmployeeTextMaxWidth,
  getOrgEditorOrderedEmployeeIds,
  getOrgEditorOrderedUnitRows,
  getOrgEditorUnitBounds,
  getOrgEditorUnitDescendantIds,
  getOrgEditorUnitDisplayName,
  getOrgEditorUnitHeight,
  getOrgEditorUnitTagFooterHeight,
  getOrgEditorUnitWidth,
  getOrgEditorVisibleEmployeeIds,
  isPointInsideRect,
  ORG_EDITOR_GRID_SIZE,
  ORG_EDITOR_UNIT_BORDER_WIDTH,
  ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING,
  ORG_EDITOR_UNIT_HEADER_HEIGHT,
  ORG_EDITOR_UNIT_HORIZONTAL_GAP,
  ORG_EDITOR_UNIT_VERTICAL_GAP,
  type OrgEditorUnitTagSummary,
  setOrgEditorUnitRowHeights,
  setOrgEditorUnitTagFooterHeight,
} from "@/lib/org-editor";
import {
  applyOrgEditorTextFormat,
  cloneOrgEditorCanvasElement,
  createOrgEditorArrowElement,
  createOrgEditorCanvasDependencyIndexes,
  createOrgEditorImageElement,
  createOrgEditorStickerElement,
  createOrgEditorTextElement,
  getOrgEditorCanvasDependentClosure,
  getOrgEditorCanvasElementAnchorPoint,
  getOrgEditorCanvasElementBounds,
  getOrgEditorCanvasElementFont,
  getOrgEditorCanvasElementsBounds,
  getOrgEditorInlineTypography,
  getOrgEditorRectAnchorPoint,
  getOrgEditorTextStyleAt,
  moveOrgEditorArrowEndpointPreservingShape,
  normalizeOrgEditorTextFormatRuns,
  ORG_EDITOR_ARROW_ANCHOR_IDS,
  ORG_EDITOR_EMPLOYEE_ANCHOR_IDS,
  ORG_EDITOR_RECT_ANCHOR_IDS,
  replaceOrgEditorTextRange,
  resolveOrgEditorCanvasElementSubset,
  resolveOrgEditorCanvasElements,
  resolveOrgEditorCanvasInlineTypography,
} from "@/lib/org-editor-canvas";
import { loadOrgEditorCanvasImageFile } from "@/lib/org-editor-canvas-image";
import type { OrgEditorImageExportSource } from "@/lib/org-editor-image-export-source";
import {
  advanceEditorRenderWindow,
  createLatestFrameScheduler,
  createSpatialIndex,
  getUnitPointerSelectionIntent,
} from "@/lib/org-editor-interaction";
import {
  getOrgEditorPerformanceDiagnostics,
  recordOrgEditorPerformance,
  resetOrgEditorPerformanceDiagnostics,
  setOrgEditorPerformanceDiagnosticsEnabled,
} from "@/lib/org-editor-performance";
import {
  loadOrgEditorCanvasFonts,
  orgEditorRichTextLayoutEngine,
} from "@/lib/org-editor-rich-text-layout";
import { customTagColorSurfaceStyle, employeeTagColorToHex } from "@/lib/tag-color";
import { cn } from "@/lib/utils";
import { useOrgStore } from "@/stores/org-store-context";

const MAX_ORGANIZATION_DOCUMENT_BYTES = 25 * 1024 * 1024;

type CanvasRichTextInput = {
  mutations?: readonly OrgEditorCanvasTextMutation[];
  selection: { end: number; start: number };
  text: string;
};

const EMPTY_EMPLOYEE_MAP = new Map<EmployeeId, Employee>();
const EMPTY_SEARCH_DOCUMENT_MAP = new Map<EmployeeId, EmployeeSearchDocument>();
const EMPTY_EMPLOYEE_DISPLAY_LAYOUTS = new Map<string, EmployeeDisplayVisualLayout>();
type AddEmployeesTarget = {
  type: "newUnit";
  point: CanvasPoint;
};
type UnitDialogState = {
  parentId: OrgEditorUnitId | null;
  point: CanvasPoint;
  unitId: OrgEditorUnitId | null;
};

type OrgEditorContextMenu =
  | {
      canvasPoint: CanvasPoint;
      screenPoint: ScreenPoint;
      type: "canvas";
    }
  | {
      canvasPoint: CanvasPoint;
      employeeId: EmployeeId;
      screenPoint: ScreenPoint;
      type: "employees";
      unitId: OrgEditorUnitId;
    }
  | {
      elementIds: OrgEditorCanvasElementId[];
      screenPoint: ScreenPoint;
      type: "elements";
    }
  | {
      staffingSlotId: OrgEditorStaffingSlotId;
      screenPoint: ScreenPoint;
      type: "staffingSlot";
      unitId: OrgEditorUnitId;
    }
  | {
      anchorUnitId: OrgEditorUnitId;
      canvasPoint: CanvasPoint;
      screenPoint: ScreenPoint;
      type: "units";
      unitIds: OrgEditorUnitId[];
    };

type OrgEditorAnchorTarget = {
  anchors: OrgEditorAnchorCandidate[];
  bounds: CanvasRect;
  nearest: OrgEditorAnchorCandidate | null;
  ownerKey: string;
  rotation: number;
};

const MIN_CANVAS_SCALE = 0.1;
const MAX_CANVAS_SCALE = 2.2;

const CANVAS_VIEWPORT_OVERSCAN_PX = 420;
const ORG_EDITOR_SPATIAL_CELL_SIZE = 512;
const ORG_EDITOR_WHEEL_COMMIT_DELAY_MS = 140;

const INITIAL_CANVAS_SIZE = { height: 720, width: 1280 };
const ORG_EDITOR_SEARCH_RESULT_LIMIT = 36;
const ORG_EDITOR_SEARCH_VIEWPORT_MARGIN = 96;

const areViewportsEqual = (first: OrgEditorCanvasViewport, second: OrgEditorCanvasViewport) =>
  first.x === second.x && first.y === second.y && first.scale === second.scale;

const matchesSearchTokens = (searchText: string, queryTokens: string[]) =>
  queryTokens.every((token) => searchText.includes(token));

const getPrimaryOrgEditorRootUnit = (units: OrgEditorUnit[], layoutMode: OrgEditorLayoutMode) => {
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

export const OrgStructureEditorTab = observer(() => {
  const t = useUiText();
  const { can } = useAccess();
  const { locale } = useAppLocale();
  const textDirection = locale === "ar" ? "rtl" : "ltr";
  const countText = useCountText();
  const format = useAppFormatter();
  const store = useOrgStore();
  const activeViewKind = store.activeOrgView?.kind ?? "system";
  const canEditLayout =
    (activeViewKind === "system" && can("editor.system.layout.update")) ||
    can("view.update", { viewId: store.activeOrgViewId });
  const canCreateView = can("view.create");
  const canUpdateView = can("view.update", { viewId: store.activeOrgViewId });
  const canDeleteView = can("view.delete");
  const canExportImage = can("editorImageExport.create");
  const measurementRevision = useSyncExternalStore(
    subscribeEmployeeDisplayTextMeasurements,
    getEmployeeDisplayMeasurementRevision,
    getEmployeeDisplayMeasurementRevision,
  );
  useEffect(() => {
    void ensureEmployeeDisplayFontsReady(store.locale);
  }, [store.locale]);
  const units = store.editorUnits;
  const editor = store.orgEditor;
  const copyEditorSelection = useCallback(() => {
    const clipboard = editor.copySelected();
    if (clipboard) void writeEditorClipboardMarker(clipboard.token);
  }, [editor]);
  const viewSettings = editor.settings;
  const distributionStyles = useMemo(
    () => ({
      assigned: customTagColorSurfaceStyle(employeeTagColorToHex(viewSettings.distributedColor)),
      sourceOnly: customTagColorSurfaceStyle(
        employeeTagColorToHex(viewSettings.undistributedColor),
      ),
    }),
    [viewSettings.distributedColor, viewSettings.undistributedColor],
  );
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const canvasWorldRef = useRef<HTMLDivElement | null>(null);
  const viewportZoomLabelRef = useRef<HTMLSpanElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const lastEmployeeSelectionRef = useRef<{
    employeeId: EmployeeId;
    unitId: OrgEditorUnitId;
  } | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [selectionPreview, setSelectionPreview] = useState<OrgEditorSelectedItem[] | null>(null);
  const [contextMenu, setContextMenu] = useState<OrgEditorContextMenu | null>(null);
  const [addEmployeesTarget, setAddEmployeesTarget] = useState<AddEmployeesTarget | null>(null);
  const [unitDialog, setUnitDialog] = useState<UnitDialogState | null>(null);
  const [staffingSlotDialog, setStaffingSlotDialog] = useState<StaffingSlotDialogState | null>(
    null,
  );
  const [employeeDialogState, setEmployeeDialogState] = useState<{
    contextUnitId: OrgEditorUnitId | null;
    employee: Employee | null;
    initialUnitIds: OrgEditorUnitId[];
  } | null>(null);
  const [exportUnitId, setExportUnitId] = useState<OrgEditorUnitId | null>(null);
  const [viewImageExportOpen, setViewImageExportOpen] = useState(false);
  const [activeCanvasTool, setActiveCanvasTool] = useState<OrgEditorCanvasTool>("select");
  const [canvasAnchorHoverScreenPoint, setCanvasAnchorHoverScreenPoint] =
    useState<ScreenPoint | null>(null);
  const [editingCanvasElementId, setEditingCanvasElementId] =
    useState<OrgEditorCanvasElementId | null>(null);
  const [editingCanvasRichTextDraft, setEditingCanvasRichTextDraft] =
    useState<OrgEditorCanvasTextDraft | null>(null);
  const editingCanvasElementIdRef = useRef<OrgEditorCanvasElementId | null>(null);
  const editingCanvasRichTextDraftRef = useRef<OrgEditorCanvasTextDraft | null>(null);
  const editingCanvasPropertyInteractionRef = useRef(false);
  const [canvasToolError, setCanvasToolError] = useState<string | null>(null);
  const [noteUnitId, setNoteUnitId] = useState<OrgEditorUnitId | null>(null);
  const [placementTarget, setPlacementTarget] = useState<{
    employeeId: EmployeeId;
    sourceUnitId: OrgEditorUnitId;
  } | null>(null);
  const { searchOpen, searchQuery } = store.editorUi;
  const [searchPinnedUnitId, setSearchPinnedUnitId] = useState<OrgEditorUnitId | null>(null);
  const canvasSizeRef = useRef(INITIAL_CANVAS_SIZE);
  const [canvasFontRevision, setCanvasFontRevision] = useState(0);
  const canvasTextFontRequestKey = useMemo(
    () =>
      [
        ...new Set(
          editor.canvasElements.flatMap((element) =>
            element.type === "text" || element.type === "sticker"
              ? [element.typography, ...element.formatRuns.map((run) => run.typography)].map(
                  getOrgEditorCanvasElementFont,
                )
              : [],
          ),
        ),
      ]
        .sort()
        .join("|"),
    [editor.canvasElements],
  );
  const renderViewportRef = useRef<OrgEditorCanvasViewport>({ ...editor.viewport });
  const [visibleWorldRect, setVisibleWorldRect] = useState<CanvasRect>(
    () =>
      advanceEditorRenderWindow({
        current: null,
        overscanScreenPixels: CANVAS_VIEWPORT_OVERSCAN_PX,
        size: INITIAL_CANVAS_SIZE,
        viewport: editor.viewport,
      }).rect,
  );
  const renderWindowRef = useRef<CanvasRect>(visibleWorldRect);
  const pendingViewportRef = useRef<OrgEditorCanvasViewport | null>(null);
  const viewportFrameSchedulerRef = useRef<ReturnType<
    typeof createLatestFrameScheduler<OrgEditorCanvasViewport>
  > | null>(null);
  const dragStateFrameSchedulerRef = useRef<ReturnType<
    typeof createLatestFrameScheduler<DragState>
  > | null>(null);
  const selectionPreviewFrameSchedulerRef = useRef<ReturnType<
    typeof createLatestFrameScheduler<OrgEditorSelectedItem[]>
  > | null>(null);
  const richTextInputFrameSchedulerRef = useRef<ReturnType<
    typeof createLatestFrameScheduler<CanvasRichTextInput>
  > | null>(null);
  const pendingRichTextInputRef = useRef<CanvasRichTextInput | null>(null);
  const richTextDraftRenderTimeoutRef = useRef<number | null>(null);
  const applyCanvasRichTextEditingRef = useRef<(input: CanvasRichTextInput) => void>(
    () => undefined,
  );
  const wheelCommitTimeoutRef = useRef<number | null>(null);
  const pasteFallbackTimeoutsRef = useRef<Map<number, number>>(new Map());
  const pasteRequestSequenceRef = useRef(0);
  const pendingPasteRequestIdsRef = useRef<number[]>([]);
  const lastPasteFallbackAtRef = useRef(0);
  const pendingKeyboardCopyTokenRef = useRef<string | null>(null);
  const [unitDragDelta, setUnitDragDelta] = useState<CanvasPoint | null>(null);
  const unitDragDeltaRef = useRef<CanvasPoint | null>(null);
  const unitDragFrameSchedulerRef = useRef<ReturnType<
    typeof createLatestFrameScheduler<CanvasPoint>
  > | null>(null);
  const edgePanFrameIdRef = useRef<number | null>(null);

  useEffect(() => {
    const diagnosticsEnabled = new URLSearchParams(window.location.search).has("editorPerformance");
    setOrgEditorPerformanceDiagnosticsEnabled(diagnosticsEnabled);
    if (!diagnosticsEnabled) return;
    resetOrgEditorPerformanceDiagnostics();
    const diagnosticsWindow = window as typeof window & {
      __ORG_TOOLS_EDITOR_PERFORMANCE__?: {
        reset: typeof resetOrgEditorPerformanceDiagnostics;
        snapshot: typeof getOrgEditorPerformanceDiagnostics;
      };
    };
    diagnosticsWindow.__ORG_TOOLS_EDITOR_PERFORMANCE__ = {
      reset: resetOrgEditorPerformanceDiagnostics,
      snapshot: getOrgEditorPerformanceDiagnostics,
    };
    return () => {
      delete diagnosticsWindow.__ORG_TOOLS_EDITOR_PERFORMANCE__;
      setOrgEditorPerformanceDiagnosticsEnabled(false);
    };
  }, []);

  const renderViewportToDom = useCallback(
    (viewport: OrgEditorCanvasViewport, forceRenderWindow = false) => {
      recordOrgEditorPerformance("viewportFrames");
      renderViewportRef.current = viewport;
      const canvas = canvasRef.current;
      const world = canvasWorldRef.current;
      const scale = Math.max(viewport.scale, MIN_CANVAS_SCALE);
      const gridSize = getAdaptiveOrgEditorGridSize(scale);
      const gridScreenSize = gridSize * scale;

      if (canvas) {
        canvas.style.backgroundPosition = `${viewport.x - gridScreenSize / 2}px ${viewport.y - gridScreenSize / 2}px`;
        canvas.style.backgroundSize = `${gridScreenSize}px ${gridScreenSize}px`;
        canvas.dataset.gridScreenSize = String(gridScreenSize);
        canvas.dataset.gridSize = String(gridSize);
        canvas.dataset.viewportX = String(viewport.x);
        canvas.dataset.viewportY = String(viewport.y);
      }
      if (world) {
        world.style.setProperty("--org-editor-canvas-ui-connector-offset", `${-10 / scale}px`);
        world.style.setProperty("--org-editor-canvas-ui-connector-size", `${7 / scale}px`);
        world.style.setProperty("--org-editor-canvas-ui-corner-offset", `${-4 / scale}px`);
        world.style.setProperty("--org-editor-canvas-ui-corner-size", `${8 / scale}px`);
        world.style.setProperty("--org-editor-canvas-ui-outline-offset", `${2 / scale}px`);
        world.style.setProperty("--org-editor-canvas-ui-outline-width", `${1 / scale}px`);
        world.style.setProperty("--org-editor-canvas-ui-rotate-offset", `${-22 / scale}px`);
        world.style.setProperty("--org-editor-canvas-ui-rotate-size", `${18 / scale}px`);
        world.style.setProperty("--org-editor-canvas-ui-side-offset", `${-6 / scale}px`);
        world.style.setProperty("--org-editor-canvas-ui-side-size", `${12 / scale}px`);
        world.style.transform = `translate(${viewport.x}px, ${viewport.y}px) scale(${scale})`;
      }
      if (viewportZoomLabelRef.current) {
        viewportZoomLabelRef.current.textContent = `${Math.round(scale * 100)}%`;
      }

      const nextWindow = advanceEditorRenderWindow({
        current: renderWindowRef.current,
        force: forceRenderWindow,
        overscanScreenPixels: CANVAS_VIEWPORT_OVERSCAN_PX,
        size: canvasSizeRef.current,
        viewport,
      });
      if (nextWindow.changed) {
        recordOrgEditorPerformance("viewportWindowInvalidations");
        renderWindowRef.current = nextWindow.rect;
        setVisibleWorldRect(nextWindow.rect);
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    const normalize = async () => {
      const fontRequests = canvasTextFontRequestKey.split("|").filter(Boolean);
      const addedFontRequest = await loadOrgEditorCanvasFonts(fontRequests);
      if (cancelled) return;
      if (addedFontRequest) {
        orgEditorRichTextLayoutEngine.invalidateFonts();
        // Fragment positions can change without changing the persisted bounding box.
        setCanvasFontRevision((revision) => revision + 1);
      }
      editor.normalizeCanvasTextGeometry(
        (element) =>
          fitCanvasTextElementHeight(element) as Extract<
            OrgEditorCanvasElement,
            { type: "sticker" | "text" }
          >,
      );
    };
    void normalize();
    return () => {
      cancelled = true;
    };
  }, [canvasTextFontRequestKey, editor]);

  useEffect(() => {
    viewportFrameSchedulerRef.current = createLatestFrameScheduler({
      cancelFrame: (frameId) => window.cancelAnimationFrame(frameId),
      onFrame: (viewport: OrgEditorCanvasViewport) => {
        pendingViewportRef.current = null;
        renderViewportToDom(viewport);
      },
      requestFrame: (callback) => window.requestAnimationFrame(callback),
    });
    unitDragFrameSchedulerRef.current = createLatestFrameScheduler({
      cancelFrame: (frameId) => window.cancelAnimationFrame(frameId),
      onFrame: (delta: CanvasPoint) => {
        unitDragDeltaRef.current = delta;
        setUnitDragDelta(delta);
      },
      requestFrame: (callback) => window.requestAnimationFrame(callback),
    });
    dragStateFrameSchedulerRef.current = createLatestFrameScheduler({
      cancelFrame: (frameId) => window.cancelAnimationFrame(frameId),
      onFrame: setDragState,
      requestFrame: (callback) => window.requestAnimationFrame(callback),
    });
    selectionPreviewFrameSchedulerRef.current = createLatestFrameScheduler({
      cancelFrame: (frameId) => window.cancelAnimationFrame(frameId),
      onFrame: setSelectionPreview,
      requestFrame: (callback) => window.requestAnimationFrame(callback),
    });
    richTextInputFrameSchedulerRef.current = createLatestFrameScheduler({
      cancelFrame: (frameId) => window.cancelAnimationFrame(frameId),
      onFrame: (input) => {
        pendingRichTextInputRef.current = null;
        applyCanvasRichTextEditingRef.current(input);
      },
      requestFrame: (callback) => window.requestAnimationFrame(callback),
    });

    return () => {
      viewportFrameSchedulerRef.current?.cancel();
      viewportFrameSchedulerRef.current = null;
      unitDragFrameSchedulerRef.current?.cancel();
      unitDragFrameSchedulerRef.current = null;
      dragStateFrameSchedulerRef.current?.cancel();
      dragStateFrameSchedulerRef.current = null;
      selectionPreviewFrameSchedulerRef.current?.cancel();
      selectionPreviewFrameSchedulerRef.current = null;
      richTextInputFrameSchedulerRef.current?.cancel();
      richTextInputFrameSchedulerRef.current = null;
      pendingRichTextInputRef.current = null;
      if (richTextDraftRenderTimeoutRef.current !== null) {
        window.clearTimeout(richTextDraftRenderTimeoutRef.current);
        richTextDraftRenderTimeoutRef.current = null;
      }
      if (wheelCommitTimeoutRef.current !== null) {
        window.clearTimeout(wheelCommitTimeoutRef.current);
        wheelCommitTimeoutRef.current = null;
      }
      for (const timeoutId of pasteFallbackTimeoutsRef.current.values()) {
        window.clearTimeout(timeoutId);
      }
      pasteFallbackTimeoutsRef.current.clear();
      pendingPasteRequestIdsRef.current = [];
      lastPasteFallbackAtRef.current = 0;
      pendingKeyboardCopyTokenRef.current = null;
      if (edgePanFrameIdRef.current !== null) {
        window.cancelAnimationFrame(edgePanFrameIdRef.current);
        edgePanFrameIdRef.current = null;
      }
    };
  }, [renderViewportToDom]);

  const scheduleViewportPreview = useCallback(
    (viewport: OrgEditorCanvasViewport) => {
      pendingViewportRef.current = viewport;
      const scheduler = viewportFrameSchedulerRef.current;

      if (scheduler) {
        scheduler.schedule(viewport);
        return;
      }

      renderViewportToDom(viewport);
    },
    [renderViewportToDom],
  );

  const commitViewport = useCallback(
    (viewport: OrgEditorCanvasViewport) => {
      viewportFrameSchedulerRef.current?.cancel();
      pendingViewportRef.current = null;
      renderViewportToDom(viewport, true);
      if (!areViewportsEqual(editor.viewport, viewport)) editor.setViewport(viewport);
    },
    [editor, renderViewportToDom],
  );

  const scheduleUnitDragPreview = useCallback((delta: CanvasPoint) => {
    const scheduler = unitDragFrameSchedulerRef.current;
    if (scheduler) {
      scheduler.schedule(delta);
      return;
    }

    unitDragDeltaRef.current = delta;
    setUnitDragDelta(delta);
  }, []);

  const clearUnitDragPreview = useCallback(() => {
    unitDragFrameSchedulerRef.current?.cancel();
    unitDragDeltaRef.current = null;
    setUnitDragDelta(null);
  }, []);

  const setTransientSelectionPreview = useCallback((items: OrgEditorSelectedItem[] | null) => {
    if (items === null) {
      selectionPreviewFrameSchedulerRef.current?.cancel();
      setSelectionPreview(null);
      return;
    }
    const scheduler = selectionPreviewFrameSchedulerRef.current;
    if (scheduler) {
      scheduler.schedule(items);
    } else {
      setSelectionPreview(items);
    }
  }, []);

  useEffect(() => {
    if (dragStateRef.current?.type === "pan" || wheelCommitTimeoutRef.current !== null) return;

    viewportFrameSchedulerRef.current?.cancel();
    pendingViewportRef.current = null;
    renderViewportToDom(editor.viewport, true);
  }, [editor, editor.viewport, renderViewportToDom]);
  const selectedItemKeySet = useMemo(
    () => new Set((selectionPreview ?? editor.selectedItems).map(createOrgEditorSelectedItemKey)),
    [editor.selectedItems, selectionPreview],
  );
  const selectedUnitIds = editor.selectedUnitIds;
  const selectedCanvasElementIds = editor.selectedElementIds;
  const sourceCanvasElementById = useMemo(
    () => new Map(editor.canvasElements.map((element) => [element.id, element] as const)),
    [editor.canvasElements],
  );
  const selectedCanvasElements = useMemo(
    () =>
      [...selectedCanvasElementIds].flatMap((elementId) => {
        const element = sourceCanvasElementById.get(elementId);
        return element ? [element] : [];
      }),
    [selectedCanvasElementIds, sourceCanvasElementById],
  );
  const activeEditorStructure = units;
  const availableEmployees = activeEditorStructure?.allEmployees ?? [];
  const employeeUnitMembershipsByEmployeeId = useMemo(
    () =>
      buildEmployeeUnitMembershipIndex(
        availableEmployees,
        activeEditorStructure?.indexes.unitsById,
      ),
    [activeEditorStructure?.indexes.unitsById, availableEmployees],
  );
  const employeeUnitContextsByEmployeeId = useMemo(
    () => buildEmployeeUnitContextIndex(availableEmployees),
    [availableEmployees],
  );
  const employeeById = activeEditorStructure?.indexes.employeesById ?? EMPTY_EMPLOYEE_MAP;
  const employeeSearchDocumentByEmployeeId =
    activeEditorStructure?.indexes.employeeSearchDocumentByEmployeeId ?? EMPTY_SEARCH_DOCUMENT_MAP;
  const positionOptions = activeEditorStructure?.indexes.positionOptions ?? [];
  const tagOptions = activeEditorStructure?.indexes.tagOptions ?? [];
  const tagOrder = useMemo(() => store.tagDefinitions.map((tag) => tag.id), [store.tagDefinitions]);
  const staffingSlotTagsById = useMemo(() => {
    const definitionById = new Map(store.tagDefinitions.map((tag) => [tag.id, tag] as const));
    return new Map(
      editor.units.flatMap((unit) =>
        unit.staffingSlots.map(
          (position) =>
            [
              position.id,
              position.tags.flatMap((assignment) => {
                const definition = definitionById.get(assignment.tagId);
                return definition
                  ? [{ ...definition, date: assignment.date } satisfies EmployeeTag]
                  : [];
              }),
            ] as const,
        ),
      ),
    );
  }, [editor.units, store.tagDefinitions]);
  const resolvedLiveEmployeeIdsByUnitId = editor.resolvedLiveEmployeeIdsByUnitId;
  const displayUnits = useMemo(
    () =>
      buildViewDisplayUnits(
        editor.units,
        resolvedLiveEmployeeIdsByUnitId,
        employeeById,
        viewSettings.excludedEmployeeTagIds,
      ),
    [
      editor.units,
      resolvedLiveEmployeeIdsByUnitId,
      employeeById,
      viewSettings.excludedEmployeeTagIds,
    ],
  );
  const distributionModeUnitIdSet = useMemo(
    () => new Set(editor.distributionModeUnitIds),
    [editor.distributionModeUnitIds],
  );
  const distributionUnitIdsByEmployeeId = useMemo(
    () => buildEditorEmployeeUnitIndex(displayUnits),
    [displayUnits],
  );
  const ordinaryUnitIdsByEmployeeId = useMemo(
    () =>
      buildEditorOrdinaryEmployeeUnitIndex(
        distributionUnitIdsByEmployeeId,
        distributionModeUnitIdSet,
      ),
    [distributionUnitIdsByEmployeeId, distributionModeUnitIdSet],
  );
  const employeeRowGeometryByUnitId = useMemo(() => {
    const geometryByUnitId = new Map<
      OrgEditorUnitId,
      {
        heights: ReadonlyMap<string, number>;
        layouts: ReadonlyMap<string, EmployeeDisplayVisualLayout>;
        orderedRows: ReturnType<typeof getOrgEditorOrderedUnitRows>;
      }
    >();
    for (const unit of displayUnits) {
      const availableWidth = Math.max(
        80,
        getOrgEditorEmployeeTextMaxWidth(getOrgEditorUnitWidth(unit)),
      );
      const heights = new Map<string, number>();
      const layouts = new Map<string, EmployeeDisplayVisualLayout>();
      const orderedRows = getOrgEditorOrderedUnitRows(
        unit,
        employeeById,
        viewSettings.groupByTag,
        tagOrder,
      );
      for (const row of orderedRows) {
        if (row.type === "employee") {
          const employee = employeeById.get(row.employeeId);
          const unitPosition = employee?.unitPositions.find(
            (position) => position.unitId === unit.id,
          );
          const richLayout = employee
            ? layoutEmployeeDisplayRichLines(
                renderEmployeeDisplayRichLines({
                  customEmployeeFieldDefinitions: store.employeeFieldDefinitions,
                  employee,
                  format: store.employeeDisplayFormats.editor,
                  positionNotSpecifiedLabel: t("Position not specified"),
                  unitContexts: unitPosition ? [createOrgUnitContext(unitPosition)] : [],
                }),
                {
                  availableWidth,
                  direction: textDirection,
                  font: getEmployeeDisplayUiFontFamily(),
                  formatTag: (tag) =>
                    tag.date
                      ? `${tag.label} · ${format.dateTime(new Date(`${tag.date}T00:00:00Z`), {
                          day: "numeric",
                          month: "short",
                          timeZone: "UTC",
                          year: "numeric",
                        })}`
                      : tag.label,
                  lineGap: store.employeeDisplayLineGaps.editor,
                  locale: store.locale,
                  measureText: employeeDisplayTextMeasureEngine.measure,
                  measurementRevision,
                  textMode: "editor",
                },
              )
            : null;
          heights.set(
            row.key,
            employee
              ? getOrgEditorEmployeeRowHeightForVisualLayout(richLayout?.height ?? 0)
              : getOrgEditorEmployeeRowHeightForDisplayLines(
                  1,
                  store.employeeDisplayLineGaps.editor,
                ),
          );
          if (richLayout) layouts.set(row.key, richLayout);
          continue;
        }
        const tags = staffingSlotTagsById.get(row.staffingSlot.id) ?? [];
        const formattedTags = tags.map((tag) =>
          tag.date
            ? `${tag.label} · ${format.dateTime(new Date(`${tag.date}T00:00:00Z`), {
                day: "numeric",
                month: "short",
                timeZone: "UTC",
                year: "numeric",
              })}`
            : tag.label,
        );
        heights.set(
          row.key,
          getOrgEditorEmployeeRowHeightForTagLabels(
            tags.map((tag) => tag.label),
            availableWidth,
            tags.map((tag, index) => formattedTags[index]?.slice(tag.label.length) ?? ""),
          ),
        );
      }
      geometryByUnitId.set(unit.id, { heights, layouts, orderedRows });
    }
    return geometryByUnitId;
  }, [
    displayUnits,
    employeeById,
    format,
    measurementRevision,
    staffingSlotTagsById,
    store.employeeDisplayFormats.editor,
    store.employeeDisplayLineGaps.editor,
    store.employeeFieldDefinitions,
    store.locale,
    t,
    tagOrder,
    textDirection,
    viewSettings.groupByTag,
  ]);
  const unitTagGeometry = useMemo(() => {
    const summaryByUnitId = new Map<OrgEditorUnitId, OrgEditorUnitTagSummary[]>();
    const footerHeightByUnitId = new Map<OrgEditorUnitId, number>();
    for (const unit of displayUnits) {
      const summary = buildOrgEditorUnitTagSummary(unit, employeeById, tagOrder);
      const footerHeight =
        unit.collapsed || !viewSettings.showTagCloud
          ? 0
          : getOrgEditorUnitTagFooterHeight(summary, getOrgEditorUnitWidth(unit) - 16);
      summaryByUnitId.set(unit.id, summary);
      footerHeightByUnitId.set(unit.id, footerHeight);
    }
    return { footerHeightByUnitId, summaryByUnitId };
  }, [displayUnits, employeeById, tagOrder, viewSettings.showTagCloud]);
  const { summaryByUnitId: unitTagSummaryByUnitId } = unitTagGeometry;
  const [unitGeometryRevision, setUnitGeometryRevision] = useState(0);
  useLayoutEffect(() => {
    for (const [unitId, geometry] of employeeRowGeometryByUnitId) {
      setOrgEditorUnitRowHeights(unitId, geometry.heights, geometry.orderedRows);
    }
    for (const [unitId, height] of unitTagGeometry.footerHeightByUnitId) {
      setOrgEditorUnitTagFooterHeight(unitId, height);
    }
    setUnitGeometryRevision((revision) => revision + 1);
  }, [employeeRowGeometryByUnitId, unitTagGeometry]);
  const unitById = useMemo(
    () => new Map(displayUnits.map((unit) => [unit.id, unit] as const)),
    [displayUnits],
  );
  const primaryRootUnit = useMemo(
    () => getPrimaryOrgEditorRootUnit(displayUnits, editor.layoutMode),
    [displayUnits, editor.layoutMode],
  );
  const hasCollapsedUnits = displayUnits.some((unit) => unit.collapsed);
  const toggleAllUnitsLabel = hasCollapsedUnits ? t("Expand all") : t("Collapse all");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const orgEditorSearchTokens = useMemo(
    () => getSearchTokens(deferredSearchQuery),
    [deferredSearchQuery],
  );
  const sourceIndex = useMemo<OrgEditorSourceIndex>(
    () => ({
      employeesById: employeeById,
    }),
    [employeeById],
  );
  const imageExportSource = useMemo<OrgEditorImageExportSource>(
    () => ({
      canvasElements: editor.canvasElements,
      customEmployeeFieldDefinitions: store.employeeFieldDefinitions,
      distributionEnabledUnitIds: distributionModeUnitIdSet,
      distributionUnitIdsByEmployeeId,
      employeeById,
      layoutMode: editor.layoutMode,
      sourceIndex,
      tagDefinitions: store.tagDefinitions,
      tagOrder,
      units: displayUnits,
      viewId: store.activeOrgViewId,
      viewSettings,
    }),
    [
      displayUnits,
      distributionModeUnitIdSet,
      distributionUnitIdsByEmployeeId,
      editor.canvasElements,
      editor.layoutMode,
      employeeById,
      sourceIndex,
      store.activeOrgViewId,
      store.employeeFieldDefinitions,
      store.tagDefinitions,
      tagOrder,
      viewSettings,
    ],
  );
  const exportUnit = exportUnitId ? (unitById.get(exportUnitId) ?? null) : null;
  const noteUnit = noteUnitId ? (unitById.get(noteUnitId) ?? null) : null;
  const placementEmployee = placementTarget
    ? (employeeById.get(placementTarget.employeeId) ?? null)
    : null;
  const placementIndex =
    placementTarget && distributionModeUnitIdSet.has(placementTarget.sourceUnitId)
      ? distributionUnitIdsByEmployeeId
      : ordinaryUnitIdsByEmployeeId;
  const placementSourceExists = Boolean(
    placementTarget &&
      placementIndex.get(placementTarget.employeeId)?.includes(placementTarget.sourceUnitId),
  );
  const placementUnits = placementTarget
    ? (placementIndex.get(placementTarget.employeeId) ?? []).flatMap((unitId) => {
        const unit = unitById.get(unitId);
        return unit ? [unit] : [];
      })
    : [];

  useEffect(() => {
    if (noteUnitId && !noteUnit) setNoteUnitId(null);
  }, [noteUnit, noteUnitId]);
  useEffect(() => {
    if (
      placementTarget &&
      (!placementEmployee || !placementSourceExists || placementUnits.length < 2)
    ) {
      setPlacementTarget(null);
    }
  }, [placementEmployee, placementSourceExists, placementTarget, placementUnits.length]);
  const orgEditorSearchResults = useMemo<OrgEditorSearchResult[]>(() => {
    if (!units || orgEditorSearchTokens.length === 0) return [];

    const unitResults: OrgEditorSearchResult[] = [];
    const employeeResults: OrgEditorSearchResult[] = [];
    const maxUnitResults = Math.min(12, ORG_EDITOR_SEARCH_RESULT_LIMIT);

    for (const unit of displayUnits) {
      if (unitResults.length >= maxUnitResults) break;

      const unitSearchText = normalizeSearchValue(getOrgEditorUnitDisplayName(unit));

      if (matchesSearchTokens(unitSearchText, orgEditorSearchTokens)) {
        unitResults.push({
          id: `unit:${unit.id}`,
          type: "unit",
          unit,
        });
      }
    }

    const maxEmployeeResults = ORG_EDITOR_SEARCH_RESULT_LIMIT - unitResults.length;

    for (const unit of displayUnits) {
      if (employeeResults.length >= maxEmployeeResults) break;

      for (const employeeId of unit.employeeIds) {
        if (employeeResults.length >= maxEmployeeResults) break;

        const employee = employeeById.get(employeeId);
        if (!employee) continue;

        const employeeSearchDocument = employeeSearchDocumentByEmployeeId.get(employeeId);
        const usernameSearchText = employee.username
          ? normalizeSearchValue(`@${employee.username}`)
          : "";
        const employeeSearchText = `${employeeSearchDocument?.searchText ?? ""} ${usernameSearchText}`;

        if (!matchesSearchTokens(employeeSearchText, orgEditorSearchTokens)) continue;

        employeeResults.push({
          employee,
          id: `employee:${unit.id}:${employee.id}`,
          type: "employee",
          unit,
        });
      }
    }

    return [...unitResults, ...employeeResults];
  }, [
    displayUnits,
    employeeById,
    employeeSearchDocumentByEmployeeId,
    orgEditorSearchTokens,
    units,
  ]);
  const employeeSummaryByUnitId = useMemo(
    () => buildOrgEditorUnitSummaryById(displayUnits),
    [displayUnits],
  );

  const screenToCanvasPoint = useCallback((point: ScreenPoint): CanvasPoint => {
    const bounds = canvasRef.current?.getBoundingClientRect();
    const viewport = pendingViewportRef.current ?? renderViewportRef.current;

    return {
      x: (point.x - (bounds?.left ?? 0) - viewport.x) / viewport.scale,
      y: (point.y - (bounds?.top ?? 0) - viewport.y) / viewport.scale,
    };
  }, []);

  const canvasToScreenPoint = useCallback((point: CanvasPoint): ScreenPoint => {
    const bounds = canvasRef.current?.getBoundingClientRect();
    const viewport = pendingViewportRef.current ?? renderViewportRef.current;
    return {
      x: (bounds?.left ?? 0) + viewport.x + point.x * viewport.scale,
      y: (bounds?.top ?? 0) + viewport.y + point.y * viewport.scale,
    };
  }, []);

  const getCanvasCenterScreenPoint = useCallback((): ScreenPoint => {
    const bounds = canvasRef.current?.getBoundingClientRect();

    return {
      x: (bounds?.left ?? 0) + (bounds?.width ?? 0) / 2,
      y: (bounds?.top ?? 0) + (bounds?.height ?? 0) / 2,
    };
  }, []);

  const getCanvasCenterPoint = useCallback(
    (): CanvasPoint => screenToCanvasPoint(getCanvasCenterScreenPoint()),
    [getCanvasCenterScreenPoint, screenToCanvasPoint],
  );

  const insertCanvasImageFile = useCallback(
    async (file: Blob, point = getCanvasCenterPoint()) => {
      if (!canEditLayout) return false;
      const source = await loadOrgEditorCanvasImageFile(file);
      if (!source) {
        setCanvasToolError(
          t("Choose a local PNG, JPEG, or WebP image up to 25 MiB and 40 megapixels."),
        );
        return false;
      }
      const element = createOrgEditorImageElement({
        dataUrl: source.dataUrl,
        intrinsicHeight: source.height,
        intrinsicWidth: source.width,
        point,
      });
      const candidate = store.createOrgToolsState();
      const activeView = candidate.organization.views.find(
        (view) => view.id === store.activeOrgViewId,
      );
      if (!activeView) return false;
      activeView.structure.canvasElements.push(element);
      if (
        new TextEncoder().encode(JSON.stringify(candidate)).byteLength >
        MAX_ORGANIZATION_DOCUMENT_BYTES
      ) {
        setCanvasToolError(t("The complete State would exceed the 25 MiB limit."));
        return false;
      }
      editor.addCanvasElement(element);
      setActiveCanvasTool("select");
      setCanvasToolError(null);
      return true;
    },
    [canEditLayout, editor, getCanvasCenterPoint, store, t],
  );

  const centerCanvasRectInViewport = useCallback(
    (
      rect: CanvasRect,
      scale: number,
      options: {
        ensureRect?: CanvasRect | null;
      } = {},
    ) => {
      const bounds = canvasRef.current?.getBoundingClientRect();
      const viewportWidth = bounds?.width ?? 0;
      const viewportHeight = bounds?.height ?? 0;
      const x = viewportWidth / 2 - (rect.x + rect.width / 2) * scale;
      let y = viewportHeight / 2 - (rect.y + rect.height / 2) * scale;
      const ensureRect = options.ensureRect;

      if (ensureRect && viewportWidth > 0 && viewportHeight > 0) {
        const margin = Math.min(
          ORG_EDITOR_SEARCH_VIEWPORT_MARGIN,
          Math.max(16, viewportHeight / 4),
        );
        const ensureTop = ensureRect.y * scale + y;
        const ensureBottom = (ensureRect.y + ensureRect.height) * scale + y;
        const minVisibleY = margin;
        const maxVisibleY = viewportHeight - margin;

        if (ensureTop < minVisibleY) {
          y += minVisibleY - ensureTop;
        } else if (ensureBottom > maxVisibleY) {
          y -= ensureBottom - maxVisibleY;
        }
      }

      commitViewport({
        scale,
        x,
        y,
      });
    },
    [commitViewport],
  );

  const centerUnitInViewport = useCallback(
    (unit: OrgEditorUnit, scale: number) => {
      centerCanvasRectInViewport(getOrgEditorUnitBounds(unit), scale);
    },
    [centerCanvasRectInViewport],
  );

  const resetViewportScale = useCallback(() => {
    const centerPoint = getCanvasCenterScreenPoint();
    const canvasPoint = screenToCanvasPoint(centerPoint);
    const bounds = canvasRef.current?.getBoundingClientRect();
    const screenX = centerPoint.x - (bounds?.left ?? 0);
    const screenY = centerPoint.y - (bounds?.top ?? 0);

    commitViewport({
      scale: 1,
      x: screenX - canvasPoint.x,
      y: screenY - canvasPoint.y,
    });
  }, [commitViewport, getCanvasCenterScreenPoint, screenToCanvasPoint]);

  const focusPrimaryRootUnit = useCallback(() => {
    if (!primaryRootUnit) return;

    editor.setSelectedItems([{ type: "unit", unitId: primaryRootUnit.id }]);
    centerUnitInViewport(primaryRootUnit, renderViewportRef.current.scale);
  }, [centerUnitInViewport, editor, primaryRootUnit]);

  const focusEmployeeOccurrence = useCallback(
    (unitId: OrgEditorUnitId, employeeId: EmployeeId, closeSearch = false) => {
      const unit = unitById.get(unitId);
      if (!unit) return;
      const shouldRevealEmployee = unit.collapsed && unit.bossEmployeeId !== employeeId;
      setContextMenu(null);
      setSearchPinnedUnitId(unitId);

      if (shouldRevealEmployee) {
        editor.setUnitsCollapsed([unitId], false);
      }

      const nextUnit = unitById.get(unitId) ?? unit;
      const unitBounds = getOrgEditorUnitBounds(nextUnit);
      const visibleEmployeeIds = getOrgEditorOrderedEmployeeIds(
        nextUnit,
        employeeById,
        viewSettings.groupByTag,
      );
      const employeeIndex = visibleEmployeeIds.indexOf(employeeId);
      const employeeBounds =
        employeeIndex >= 0 ? getOrgEditorEmployeeBounds(nextUnit, employeeIndex) : null;

      editor.setSelectedItems([
        {
          employeeId,
          type: "employee",
          unitId: nextUnit.id,
        },
      ]);
      lastEmployeeSelectionRef.current = {
        employeeId,
        unitId: nextUnit.id,
      };
      centerCanvasRectInViewport(unitBounds, renderViewportRef.current.scale, {
        ensureRect: employeeBounds,
      });
      if (closeSearch) store.setEditorUi({ searchOpen: false, searchQuery: "" });
    },
    [centerCanvasRectInViewport, editor, employeeById, store, unitById, viewSettings.groupByTag],
  );

  const selectOrgEditorSearchResult = useCallback(
    (result: OrgEditorSearchResult) => {
      if (result.type === "unit") {
        setContextMenu(null);
        setSearchPinnedUnitId(result.unit.id);
        editor.setSelectedItems([{ type: "unit", unitId: result.unit.id }]);
        centerCanvasRectInViewport(getOrgEditorUnitBounds(result.unit), 1);
        store.setEditorUi({ searchOpen: false, searchQuery: "" });
        return;
      }

      focusEmployeeOccurrence(result.unit.id, result.employee.id, true);
    },
    [centerCanvasRectInViewport, editor, focusEmployeeOccurrence, store],
  );

  useEffect(() => {
    const canvasElement = canvasRef.current;
    if (!canvasElement) return;

    const updateCanvasSize = () => {
      const bounds = canvasElement.getBoundingClientRect();
      const nextSize = {
        height: Math.max(1, Math.round(bounds.height)),
        width: Math.max(1, Math.round(bounds.width)),
      };
      const currentSize = canvasSizeRef.current;
      if (currentSize.height === nextSize.height && currentSize.width === nextSize.width) return;
      canvasSizeRef.current = nextSize;
      renderViewportToDom(renderViewportRef.current, true);
    };

    updateCanvasSize();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateCanvasSize);
      return () => window.removeEventListener("resize", updateCanvasSize);
    }

    const resizeObserver = new ResizeObserver(updateCanvasSize);
    resizeObserver.observe(canvasElement);

    return () => resizeObserver.disconnect();
  }, [renderViewportToDom]);
  const connectionDragUnitId = dragState?.type === "connection" ? dragState.unitId : null;

  const pinnedVisibleUnitIds = useMemo(() => {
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
  }, [connectionDragUnitId, contextMenu, dragState, exportUnitId, searchPinnedUnitId]);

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
    [canvasElementOrderById, canvasElementSpatialIndex, unitSpatialIndex, withUnitPreviewPosition],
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

  const setActiveDragState = useCallback((nextDragState: DragState | null) => {
    dragStateFrameSchedulerRef.current?.cancel();
    dragStateRef.current = nextDragState;
    setDragState(nextDragState);
  }, []);

  const scheduleActiveDragState = useCallback((nextDragState: DragState) => {
    dragStateRef.current = nextDragState;
    const scheduler = dragStateFrameSchedulerRef.current;
    if (scheduler) {
      scheduler.schedule(nextDragState);
    } else {
      setDragState(nextDragState);
    }
  }, []);

  const connectionDropTargetUnit =
    dragState?.type === "connection"
      ? getConnectionDropTarget(dragState.unitId, screenToCanvasPoint(dragState.currentScreenPoint))
      : null;
  const connectionDragPath = (() => {
    if (dragState?.type !== "connection") return null;

    const unit = unitById.get(dragState.unitId);
    if (!unit) return null;

    const unitBounds = getOrgEditorUnitBounds(unit);
    const currentPoint = screenToCanvasPoint(dragState.currentScreenPoint);
    const startPoint =
      editor.layoutMode === "leftRight"
        ? {
            x: unitBounds.x,
            y: unitBounds.y + unitBounds.height / 2,
          }
        : {
            x: unitBounds.x + unitBounds.width / 2,
            y: unitBounds.y,
          };

    return connectionCurve(editor.layoutMode, startPoint, currentPoint);
  })();
  const activeCanvasAnchorTarget =
    dragState?.type === "canvasElement" &&
    (dragState.handle.type === "attach" || dragState.handle.type === "arrowEndpoint")
      ? getCanvasAnchorTarget(
          screenToCanvasPoint(dragState.currentScreenPoint),
          dragState.sourceElements[0]?.id,
        )
      : dragState?.type === "canvasArrowCreate"
        ? getCanvasAnchorTarget(
            screenToCanvasPoint(dragState.currentScreenPoint),
            dragState.draft.id,
          )
        : activeCanvasTool === "arrow" && canvasAnchorHoverScreenPoint
          ? getCanvasAnchorTarget(screenToCanvasPoint(canvasAnchorHoverScreenPoint))
          : null;
  const activeCanvasAnchorCandidate = activeCanvasAnchorTarget?.nearest ?? null;

  useEffect(() => {
    if (!contextMenu) return;

    const closeContextMenu = () => setContextMenu(null);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;

      if (document.querySelector("[data-org-editor-submenu]")) {
        return;
      }

      const eventTarget = event.target;
      if (eventTarget instanceof Element && eventTarget.closest("[data-org-editor-submenu]")) {
        return;
      }

      closeContextMenu();
    };

    window.addEventListener("pointerdown", closeContextMenu);
    window.addEventListener("wheel", closeContextMenu);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("pointerdown", closeContextMenu);
      window.removeEventListener("wheel", closeContextMenu);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [contextMenu]);

  useEffect(() => {
    if (!searchPinnedUnitId) return;

    const timeoutId = window.setTimeout(() => setSearchPinnedUnitId(null), 800);

    return () => window.clearTimeout(timeoutId);
  }, [searchPinnedUnitId]);

  useEditorPointer({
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
  });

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
  }, [can, canEditLayout, contextMenu, editor, getCanvasCenterPoint, store]);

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

  const handleWheel = useCallback(
    (event: WheelEvent) => {
      event.preventDefault();
      const currentViewport = pendingViewportRef.current ?? renderViewportRef.current;
      const nextScale = clamp(
        currentViewport.scale * (event.deltaY > 0 ? 0.92 : 1.08),
        MIN_CANVAS_SCALE,
        MAX_CANVAS_SCALE,
      );
      const screenPoint = { x: event.clientX, y: event.clientY };
      const bounds = canvasRef.current?.getBoundingClientRect();
      const canvasPoint = {
        x: (screenPoint.x - (bounds?.left ?? 0) - currentViewport.x) / currentViewport.scale,
        y: (screenPoint.y - (bounds?.top ?? 0) - currentViewport.y) / currentViewport.scale,
      };
      const nextViewport = {
        scale: nextScale,
        x: screenPoint.x - (bounds?.left ?? 0) - canvasPoint.x * nextScale,
        y: screenPoint.y - (bounds?.top ?? 0) - canvasPoint.y * nextScale,
      };

      scheduleViewportPreview(nextViewport);
      if (wheelCommitTimeoutRef.current !== null) {
        window.clearTimeout(wheelCommitTimeoutRef.current);
      }
      wheelCommitTimeoutRef.current = window.setTimeout(() => {
        wheelCommitTimeoutRef.current = null;
        commitViewport(pendingViewportRef.current ?? renderViewportRef.current);
      }, ORG_EDITOR_WHEEL_COMMIT_DELAY_MS);
    },
    [commitViewport, scheduleViewportPreview],
  );

  useEffect(() => {
    if (!units) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", handleWheel);
  }, [handleWheel, units]);

  if (!units) return null;

  const openCreateUnit = (point: CanvasPoint, parentId: OrgEditorUnitId | null = null) => {
    if (!can("unit.create", parentId ? { unitId: parentId } : undefined)) return;
    setUnitDialog({ parentId, point, unitId: null });
    setContextMenu(null);
  };

  const openEditUnit = (unit: OrgEditorUnit) => {
    if (!can("unit.update", { unitId: unit.id })) return;
    setUnitDialog({
      parentId: unit.parentId,
      point: { x: unit.x, y: unit.y },
      unitId: unit.id,
    });
    setContextMenu(null);
  };

  const openCreateChildUnit = (unitId: OrgEditorUnitId) => {
    if (!can("unit.create", { unitId })) return;
    const parentUnit = editor.units.find((unit) => unit.id === unitId);
    if (!parentUnit) return;

    const parentHeight = getOrgEditorUnitHeight(parentUnit);
    const parentWidth = getOrgEditorUnitWidth(parentUnit);
    const point =
      editor.layoutMode === "topDown"
        ? {
            x: parentUnit.x + parentWidth / 2,
            y: parentUnit.y + parentHeight + ORG_EDITOR_UNIT_VERTICAL_GAP + 80,
          }
        : {
            x: parentUnit.x + parentWidth + ORG_EDITOR_UNIT_HORIZONTAL_GAP + parentWidth / 2,
            y: parentUnit.y + 80,
          };

    openCreateUnit(point, unitId);
  };

  const openCreateEmployeeForUnits = (unitIds: OrgEditorUnitId[]) => {
    if (
      !can("employee.create") ||
      unitIds.some((unitId) => !can("employee.assignments.update", { unitId }))
    )
      return;
    setEmployeeDialogState({
      contextUnitId: unitIds[0] ?? null,
      employee: null,
      initialUnitIds: unitIds,
    });
    setAddEmployeesTarget(null);
    setContextMenu(null);
  };

  const openCreateEmployeeAtPoint = (point: CanvasPoint) => {
    if (!can("employee.create") || !can("employee.assignments.update") || !can("unit.create"))
      return;
    const unitName = t("Employees");
    const unitId = editor.addUnit({
      name: unitName,
      x: point.x - getOrgEditorUnitWidth({ name: unitName }) / 2,
      y: point.y - 80,
    });

    openCreateEmployeeForUnits([unitId]);
  };

  const addEmployeeSourcesToUnit = (
    unitId: OrgEditorUnitId,
    employeeIds: EmployeeId[],
    bossEmployeeId?: EmployeeId | null,
    employeePositions: OrgEditorEmployeePosition[] = [],
  ) => {
    editor.addEmployeesToUnit(unitId, employeeIds);
    if (bossEmployeeId !== undefined) editor.setUnitBoss(unitId, bossEmployeeId ?? null);
    for (const employeePosition of employeePositions) {
      const employee = units?.indexes.employeesById.get(employeePosition.employeeId);
      if (!employee) continue;
      const assignments = employee.unitPositions
        .filter((position) => position.unitId !== unitId)
        .map((position) => ({
          isBoss: position.isBoss,
          position: position.position,
          unitId: position.unitId,
        }));
      assignments.push({
        isBoss: bossEmployeeId === employeePosition.employeeId,
        position: employeePosition.position,
        unitId,
      });
      editor.setEmployeeAssignments(employeePosition.employeeId, assignments);
    }
  };

  const zoomAt = (screenPoint: ScreenPoint, nextScale: number) => {
    if (wheelCommitTimeoutRef.current !== null) {
      window.clearTimeout(wheelCommitTimeoutRef.current);
      wheelCommitTimeoutRef.current = null;
    }
    const canvasPoint = screenToCanvasPoint(screenPoint);
    const bounds = canvasRef.current?.getBoundingClientRect();
    const screenX = screenPoint.x - (bounds?.left ?? 0);
    const screenY = screenPoint.y - (bounds?.top ?? 0);

    commitViewport({
      scale: nextScale,
      x: screenX - canvasPoint.x * nextScale,
      y: screenY - canvasPoint.y * nextScale,
    });
  };

  const finishWheelPreview = () => {
    if (wheelCommitTimeoutRef.current === null) return;

    window.clearTimeout(wheelCommitTimeoutRef.current);
    wheelCommitTimeoutRef.current = null;
    commitViewport(pendingViewportRef.current ?? renderViewportRef.current);
  };

  const startCanvasArrowGesture = (event: React.PointerEvent<Element>) => {
    if (!canEditLayout || activeCanvasTool !== "arrow" || event.button !== 0) return false;
    event.preventDefault();
    event.stopPropagation();
    const screenPoint = getPointerScreenPoint(event.nativeEvent);
    const canvasPoint = screenToCanvasPoint(screenPoint);
    const candidate = getNearestCanvasAnchor(canvasPoint);
    const startPoint = candidate?.point ?? canvasPoint;
    const draft = createOrgEditorArrowElement(startPoint, startPoint);
    draft.start.attachment = candidate ? { offset: { x: 0, y: 0 }, target: candidate.ref } : null;
    setCanvasAnchorHoverScreenPoint(null);
    setActiveDragState({
      currentScreenPoint: screenPoint,
      draft,
      startCanvasPoint: startPoint,
      startScreenPoint: screenPoint,
      startViewport: { ...renderViewportRef.current },
      type: "canvasArrowCreate",
    });
    return true;
  };

  const handleCanvasPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activeCanvasTool !== "arrow" || dragStateRef.current) {
      if (canvasAnchorHoverScreenPoint) setCanvasAnchorHoverScreenPoint(null);
      return;
    }
    setCanvasAnchorHoverScreenPoint(getPointerScreenPoint(event.nativeEvent));
  };

  const handleCanvasPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    setContextMenu(null);
    finishWheelPreview();

    if (event.button === 1) {
      event.preventDefault();
      setActiveDragState({
        clearSelectionOnClick: false,
        startScreenPoint: getPointerScreenPoint(event.nativeEvent),
        startViewport: renderViewportRef.current,
        type: "pan",
      });
      return;
    }

    if (event.button !== 0) return;

    const screenPoint = getPointerScreenPoint(event.nativeEvent);
    const canvasPoint = screenToCanvasPoint(screenPoint);
    if (canEditLayout && (activeCanvasTool === "text" || activeCanvasTool === "sticker")) {
      event.preventDefault();
      const element =
        activeCanvasTool === "text"
          ? { ...createOrgEditorTextElement(canvasPoint), text: t("Text") }
          : { ...createOrgEditorStickerElement(canvasPoint), text: t("Note") };
      editor.addCanvasElement(element);
      editingCanvasPropertyInteractionRef.current = false;
      editingCanvasElementIdRef.current = element.id;
      setEditingCanvasElementId(element.id);
      const draft: OrgEditorCanvasTextDraft = {
        formatRuns: element.formatRuns,
        pendingTypography: null,
        selection: { end: element.text.length, start: element.text.length },
        text: element.text,
      };
      editingCanvasRichTextDraftRef.current = draft;
      setEditingCanvasRichTextDraft(draft);
      setActiveCanvasTool("select");
      return;
    }
    if (startCanvasArrowGesture(event)) return;

    if (event.metaKey || event.ctrlKey) {
      event.preventDefault();
      setActiveDragState({
        currentScreenPoint: screenPoint,
        startCanvasPoint: canvasPoint,
        startScreenPoint: screenPoint,
        startViewport: { ...renderViewportRef.current },
        type: "select",
      });
      return;
    }

    event.preventDefault();
    setActiveDragState({
      clearSelectionOnClick: true,
      startScreenPoint: screenPoint,
      startViewport: renderViewportRef.current,
      type: "pan",
    });
  };

  const handleCanvasContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!can("unit.create") && !can("employee.create")) return;
    const screenPoint = { x: event.clientX, y: event.clientY };

    setContextMenu({
      canvasPoint: screenToCanvasPoint(screenPoint),
      screenPoint,
      type: "canvas",
    });
  };

  const handleEmptyCanvasAddClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (!can("unit.create") && !can("employee.create")) return;
    const screenPoint = getCanvasCenterScreenPoint();

    setContextMenu({
      canvasPoint: screenToCanvasPoint(screenPoint),
      screenPoint,
      type: "canvas",
    });
  };

  const cancelCanvasRichTextDraftRender = () => {
    if (richTextDraftRenderTimeoutRef.current === null) return;
    window.clearTimeout(richTextDraftRenderTimeoutRef.current);
    richTextDraftRenderTimeoutRef.current = null;
  };

  const scheduleCanvasRichTextDraftRender = () => {
    cancelCanvasRichTextDraftRender();
    richTextDraftRenderTimeoutRef.current = window.setTimeout(() => {
      richTextDraftRenderTimeoutRef.current = null;
      const draft = editingCanvasRichTextDraftRef.current;
      if (draft) setEditingCanvasRichTextDraft(draft);
    }, 250);
  };

  const finishCanvasTextEditing = () => {
    richTextInputFrameSchedulerRef.current?.flush();
    cancelCanvasRichTextDraftRender();
    const elementId = editingCanvasElementIdRef.current;
    const richTextDraft = editingCanvasRichTextDraftRef.current;
    editingCanvasPropertyInteractionRef.current = false;
    editingCanvasElementIdRef.current = null;
    editingCanvasRichTextDraftRef.current = null;
    setEditingCanvasElementId(null);
    setEditingCanvasRichTextDraft(null);
    if (!elementId || !richTextDraft) return;
    if (new TextEncoder().encode(richTextDraft.text).byteLength > 64 * 1024) {
      setCanvasToolError(t("Canvas text can contain at most 64 KiB."));
      return;
    }
    editor.updateCanvasElements(
      [elementId],
      (element) =>
        element.type === "text" || element.type === "sticker"
          ? fitCanvasTextElementHeight({
              ...element,
              formatRuns: richTextDraft.formatRuns,
              text: richTextDraft.text,
            })
          : element,
      "Edit canvas text",
    );
    setCanvasToolError(null);
  };

  const handleCanvasPointerDownCapture = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!editingCanvasElementIdRef.current) return;
    const target = event.target;
    if (target instanceof Element && target.closest("[data-canvas-text-editor]")) return;
    finishCanvasTextEditing();
  };

  const applyCanvasRichTextEditing = ({ mutations, selection, text }: CanvasRichTextInput) => {
    const elementId = editingCanvasElementIdRef.current;
    const draft = editingCanvasRichTextDraftRef.current;
    const element = editor.canvasElements.find(
      (candidate): candidate is Extract<OrgEditorCanvasElement, { type: "sticker" | "text" }> =>
        candidate.id === elementId && (candidate.type === "text" || candidate.type === "sticker"),
    );
    if (!elementId || !draft || !element) return;
    const base = resolveOrgEditorCanvasInlineTypography(
      getOrgEditorInlineTypography(element.typography),
    );
    let result: ReturnType<typeof replaceOrgEditorTextRange>;
    if (mutations && mutations.length > 0) {
      if (draft.formatRuns.length === 0 && draft.pendingTypography === null) {
        result = { formatRuns: [], selection: selection.end, text };
      } else {
        let currentText = draft.text;
        let currentFormatRuns = draft.formatRuns;
        for (const mutation of mutations) {
          const styleIndex = Math.max(0, Math.min(currentText.length - 1, mutation.start));
          const mutationResult = replaceOrgEditorTextRange({
            end: mutation.end,
            formatRuns: currentFormatRuns,
            graphemeSafeRange: true,
            insertedText: mutation.insertedText,
            insertedTypography:
              draft.pendingTypography ??
              getOrgEditorTextStyleAt(base, currentFormatRuns, styleIndex),
            start: mutation.start,
            text: currentText,
            typography: element.typography,
          });
          currentText = mutationResult.text;
          currentFormatRuns = mutationResult.formatRuns;
        }
        if (currentText !== text) {
          applyCanvasRichTextEditing({ selection, text });
          return;
        }
        result = { formatRuns: currentFormatRuns, selection: selection.end, text: currentText };
      }
    } else {
      let prefixLength = 0;
      while (
        prefixLength < draft.text.length &&
        prefixLength < text.length &&
        draft.text[prefixLength] === text[prefixLength]
      ) {
        prefixLength += 1;
      }
      let suffixLength = 0;
      while (
        suffixLength < draft.text.length - prefixLength &&
        suffixLength < text.length - prefixLength &&
        draft.text[draft.text.length - 1 - suffixLength] === text[text.length - 1 - suffixLength]
      ) {
        suffixLength += 1;
      }
      const replacedEnd = draft.text.length - suffixLength;
      const insertedText = text.slice(prefixLength, text.length - suffixLength);
      const styleIndex = Math.max(0, Math.min(draft.text.length - 1, draft.selection.start));
      result = replaceOrgEditorTextRange({
        end: replacedEnd,
        formatRuns: draft.formatRuns,
        insertedText,
        insertedTypography:
          draft.pendingTypography ?? getOrgEditorTextStyleAt(base, draft.formatRuns, styleIndex),
        start: prefixLength,
        text: draft.text,
        typography: element.typography,
      });
    }
    const nextDraft: OrgEditorCanvasTextDraft = {
      ...draft,
      formatRuns: result.formatRuns,
      selection,
      text: result.text,
    };
    editingCanvasRichTextDraftRef.current = nextDraft;
    scheduleCanvasRichTextDraftRender();
  };
  applyCanvasRichTextEditingRef.current = applyCanvasRichTextEditing;

  const updateCanvasRichTextEditing = (
    text: string,
    selection: { end: number; start: number },
    mutation?: OrgEditorCanvasTextMutation,
  ) => {
    cancelCanvasRichTextDraftRender();
    const pendingInput = pendingRichTextInputRef.current;
    const input: CanvasRichTextInput = {
      ...(mutation ? { mutations: [...(pendingInput?.mutations ?? []), mutation] } : {}),
      selection,
      text,
    };
    pendingRichTextInputRef.current = input;
    const scheduler = richTextInputFrameSchedulerRef.current;
    if (scheduler) scheduler.schedule(input);
    else applyCanvasRichTextEditing(input);
  };

  const updateCanvasRichTextSelection = (selection: { end: number; start: number }) => {
    const pendingInput = pendingRichTextInputRef.current;
    if (pendingInput) {
      cancelCanvasRichTextDraftRender();
      const nextInput = { ...pendingInput, selection };
      pendingRichTextInputRef.current = nextInput;
      richTextInputFrameSchedulerRef.current?.schedule(nextInput);
      return;
    }
    const draft = editingCanvasRichTextDraftRef.current;
    if (!draft) return;
    if (draft.selection.start === selection.start && draft.selection.end === selection.end) return;
    cancelCanvasRichTextDraftRender();
    const nextDraft = { ...draft, pendingTypography: null, selection };
    editingCanvasRichTextDraftRef.current = nextDraft;
    setEditingCanvasRichTextDraft(nextDraft);
  };

  const updateCanvasTextTypography = (patch: Partial<OrgEditorInlineTypography>) => {
    richTextInputFrameSchedulerRef.current?.flush();
    const elementId = editingCanvasElementIdRef.current;
    const draft = editingCanvasRichTextDraftRef.current;
    const editingElement = editor.canvasElements.find(
      (candidate): candidate is Extract<OrgEditorCanvasElement, { type: "sticker" | "text" }> =>
        candidate.id === elementId && (candidate.type === "text" || candidate.type === "sticker"),
    );
    if (editingElement && draft) {
      const { end, start } = draft.selection;
      const base = resolveOrgEditorCanvasInlineTypography(
        getOrgEditorInlineTypography(editingElement.typography),
      );
      const styleIndex = Math.max(0, Math.min(draft.text.length - 1, start));
      const nextDraft: OrgEditorCanvasTextDraft =
        start === end
          ? {
              ...draft,
              pendingTypography: resolveOrgEditorCanvasInlineTypography({
                ...(draft.pendingTypography ??
                  getOrgEditorTextStyleAt(base, draft.formatRuns, styleIndex)),
                ...patch,
              }),
            }
          : {
              ...draft,
              formatRuns: applyOrgEditorTextFormat({
                end,
                formatRuns: draft.formatRuns,
                patch,
                start,
                text: draft.text,
                typography: editingElement.typography,
              }),
              pendingTypography: null,
            };
      editingCanvasRichTextDraftRef.current = nextDraft;
      cancelCanvasRichTextDraftRender();
      setEditingCanvasRichTextDraft(nextDraft);
      return;
    }
    editor.updateCanvasElements(selectedCanvasElementIds, (element) => {
      if (element.type !== "text" && element.type !== "sticker") return element;
      const typography = {
        ...element.typography,
        ...patch,
        verticalAlign:
          element.type === "text" ? ("top" as const) : element.typography.verticalAlign,
      };
      const formatRuns = normalizeOrgEditorTextFormatRuns(
        element.text,
        typography,
        element.formatRuns.map((run) => ({
          ...run,
          typography: resolveOrgEditorCanvasInlineTypography({ ...run.typography, ...patch }),
        })),
      );
      return fitCanvasTextElementHeight({
        ...element,
        formatRuns,
        typography,
      });
    });
  };

  const handleCanvasElementPointerDown = (
    event: React.PointerEvent<Element>,
    element: OrgEditorCanvasElement,
  ) => {
    if (event.button !== 0) return;
    if (startCanvasArrowGesture(event)) return;
    event.preventDefault();
    event.stopPropagation();
    setContextMenu(null);
    const item = { elementId: element.id, type: "element" } as const;
    const mode = selectionModeFromEvent(event);
    const preserveForPotentialGroupDrag =
      mode === "replace" &&
      selectedCanvasElementIds.has(element.id) &&
      editor.selectedItems.length > 1;
    if (!preserveForPotentialGroupDrag) {
      if (mode === "replace") editor.setSelectedItems([item]);
      else editor.selectItem(item, mode);
    }
    if (!canEditLayout) return;
    const elementIds = [...editor.selectedElementIds];
    if (!editor.selectedElementIds.has(element.id)) return;
    const sourceElements = elementIds.flatMap((elementId) => {
      const resolved = resolvedCanvasElementById.get(elementId)?.element;
      return resolved ? [cloneOrgEditorCanvasElement(resolved)] : [];
    });
    const sourceBounds = getOrgEditorCanvasElementsBounds(sourceElements);
    if (!sourceBounds) return;
    const screenPoint = getPointerScreenPoint(event.nativeEvent);
    setActiveDragState({
      currentScreenPoint: screenPoint,
      elementIds,
      handle: { type: "move" },
      preserveAspectRatio: event.shiftKey,
      selectOnClick: preserveForPotentialGroupDrag ? item : null,
      sourceBounds,
      sourceElements,
      startCanvasPoint: screenToCanvasPoint(screenPoint),
      startScreenPoint: screenPoint,
      startUnitPositions: editor.units
        .filter((unit) => editor.selectedUnitIds.has(unit.id))
        .map((unit) => ({ unitId: unit.id, x: unit.x, y: unit.y })),
      startViewport: { ...renderViewportRef.current },
      type: "canvasElement",
    });
  };

  const handleCanvasElementContextMenu = (
    event: React.MouseEvent<Element>,
    element: OrgEditorCanvasElement,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    if (!canEditLayout) return;
    finishWheelPreview();
    const elementIds = selectedCanvasElementIds.has(element.id)
      ? [...selectedCanvasElementIds]
      : [element.id];
    editor.setSelectedItems(
      elementIds.map((elementId) => ({ elementId, type: "element" as const })),
    );
    setContextMenu({
      elementIds,
      screenPoint: { x: event.clientX, y: event.clientY },
      type: "elements",
    });
  };

  const handleCanvasElementHandlePointerDown = (
    event: React.PointerEvent<Element>,
    element: OrgEditorCanvasElement,
    handle: OrgEditorCanvasElementHandle,
  ) => {
    if (!canEditLayout || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    setContextMenu(null);
    if (!selectedCanvasElementIds.has(element.id)) {
      editor.setSelectedItems([{ elementId: element.id, type: "element" }]);
    }
    const elementIds =
      handle.type === "arrowControl" || handle.type === "arrowEndpoint" || handle.type === "attach"
        ? [element.id]
        : [...editor.selectedElementIds];
    const sourceElements = elementIds.flatMap((elementId) => {
      const resolved = resolvedCanvasElementById.get(elementId)?.element;
      return resolved ? [cloneOrgEditorCanvasElement(resolved)] : [];
    });
    const sourceBounds = getOrgEditorCanvasElementsBounds(sourceElements);
    if (!sourceBounds) return;
    const screenPoint = getPointerScreenPoint(event.nativeEvent);
    setActiveDragState({
      currentScreenPoint: screenPoint,
      elementIds,
      handle,
      preserveAspectRatio: event.shiftKey,
      selectOnClick: null,
      sourceBounds,
      sourceElements,
      startCanvasPoint: screenToCanvasPoint(screenPoint),
      startScreenPoint: screenPoint,
      startUnitPositions: [],
      startViewport: { ...renderViewportRef.current },
      type: "canvasElement",
    });
  };

  const startCanvasTextEditing = (elementId: OrgEditorCanvasElementId) => {
    if (!canEditLayout) return;
    const element = editor.canvasElements.find((candidate) => candidate.id === elementId);
    if (element?.type !== "text" && element?.type !== "sticker") return;
    if (!selectedCanvasElementIds.has(elementId)) {
      editor.setSelectedItems([{ elementId, type: "element" }]);
    }
    editingCanvasElementIdRef.current = elementId;
    editingCanvasPropertyInteractionRef.current = false;
    cancelCanvasRichTextDraftRender();
    setEditingCanvasElementId(elementId);
    const draft: OrgEditorCanvasTextDraft = {
      formatRuns: element.formatRuns,
      pendingTypography: null,
      selection: { end: element.text.length, start: element.text.length },
      text: element.text,
    };
    editingCanvasRichTextDraftRef.current = draft;
    setEditingCanvasRichTextDraft(draft);
  };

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

  const selectedEmployeeCount = editor.selectedItems.filter(
    (item) => item.type === "employee",
  ).length;
  const selectedUnitCount = editor.selectedItems.filter((item) => item.type === "unit").length;
  const contextEmployeeUnit =
    contextMenu?.type === "employees" ? (unitById.get(contextMenu.unitId) ?? null) : null;
  const contextEmployee =
    contextMenu?.type === "employees" ? employeeById.get(contextMenu.employeeId) : null;
  const contextStaffingSlotUnit =
    contextMenu?.type === "staffingSlot" ? (unitById.get(contextMenu.unitId) ?? null) : null;
  const contextStaffingSlot =
    contextMenu?.type === "staffingSlot"
      ? (contextStaffingSlotUnit?.staffingSlots.find(
          (position) => position.id === contextMenu.staffingSlotId,
        ) ?? null)
      : null;
  const contextTagEmployees = (() => {
    if (contextMenu?.type !== "employees") return [];

    const employeeIds = new Set(
      editor.selectedItems.flatMap((item) => (item.type === "employee" ? [item.employeeId] : [])),
    );

    return [...employeeIds].flatMap((employeeId) => {
      const employee = employeeById.get(employeeId);
      return employee ? [employee] : [];
    });
  })();
  const contextMenuSingleUnitId =
    contextMenu?.type === "units" && contextMenu.unitIds.length === 1
      ? (contextMenu.unitIds[0] ?? null)
      : null;
  const contextMenuSingleUnit =
    contextMenuSingleUnitId !== null ? (unitById.get(contextMenuSingleUnitId) ?? null) : null;
  const editedUnit =
    unitDialog?.unitId !== null && unitDialog?.unitId !== undefined
      ? (editor.units.find((unit) => unit.id === unitDialog.unitId) ?? null)
      : null;
  const editedStaffingSlot = staffingSlotDialog
    ? (unitById
        .get(staffingSlotDialog.unitId)
        ?.staffingSlots.find((position) => position.id === staffingSlotDialog.staffingSlotId) ??
      null)
    : null;
  const unitDialogParentName =
    unitDialog?.parentId !== null && unitDialog?.parentId !== undefined
      ? (unitById.get(unitDialog.parentId)?.name ?? null)
      : null;
  const pasteContextMenuLabel =
    editor.hasClipboardUnits && editor.hasClipboardEmployees
      ? t("Paste Units and Employees")
      : editor.hasClipboardUnits
        ? editor.clipboard?.units.length === 1
          ? t("Paste Unit")
          : t("Paste Units")
        : editor.clipboard?.employeeIds.length === 1
          ? t("Paste Employee")
          : t("Paste Employees");
  const selectionRect =
    dragState?.type === "select"
      ? getSelectionRect(
          canvasToScreenPoint(dragState.startCanvasPoint),
          dragState.currentScreenPoint,
        )
      : null;
  const employeeDragPreview = getOrgEditorEmployeeDragPreview(dragState, employeeById);
  const employeeDragSourceUnitIds =
    dragState?.type === "employee"
      ? getOrgEditorEmployeeDragSourceUnitIds(dragState.selectedItems)
      : null;
  const employeeDropTarget = employeeDragPreview
    ? getEmployeeDropTarget(
        screenToCanvasPoint(employeeDragPreview.point),
        employeeDragSourceUnitIds ?? undefined,
      )
    : null;
  const staffingSlotDropTarget =
    dragState?.type === "staffingSlot" &&
    Math.hypot(
      dragState.currentScreenPoint.x - dragState.startScreenPoint.x,
      dragState.currentScreenPoint.y - dragState.startScreenPoint.y,
    ) > DRAG_START_THRESHOLD
      ? getStaffingSlotDropTarget(screenToCanvasPoint(dragState.currentScreenPoint))
      : null;
  const renderedViewport = renderViewportRef.current;
  const canvasGridSize = getAdaptiveOrgEditorGridSize(renderedViewport.scale);
  const canvasGridScreenSize = canvasGridSize * renderedViewport.scale;
  const renderCanvasElementLayer = (layer: OrgEditorCanvasElement["layer"]) =>
    visibleCanvasElements
      .filter((element) => element.layer === layer)
      .map((element) => (
        <OrgEditorCanvasElementNode
          editingRichTextDraft={
            editingCanvasElementId === element.id ? editingCanvasRichTextDraft : null
          }
          element={element}
          fontRevision={
            element.type === "text" || element.type === "sticker" ? canvasFontRevision : 0
          }
          imageUnavailableLabel={t("Image unavailable")}
          isSelected={selectedCanvasElementIds.has(element.id)}
          key={element.id}
          onDoubleClick={startCanvasTextEditing}
          onContextMenu={handleCanvasElementContextMenu}
          onEditingRichTextChange={updateCanvasRichTextEditing}
          onEditingSelectionChange={updateCanvasRichTextSelection}
          onEditingFocus={() => {
            editingCanvasPropertyInteractionRef.current = false;
          }}
          onFinishEditing={finishCanvasTextEditing}
          onHandlePointerDown={handleCanvasElementHandlePointerDown}
          onPointerDown={handleCanvasElementPointerDown}
          shouldKeepEditingOnBlur={() => editingCanvasPropertyInteractionRef.current}
          showHandles={selectedCanvasElementIds.size === 1}
        />
      ));

  return (
    <>
      <section
        className="@container/editor relative min-h-0 min-w-0 flex-1 overflow-hidden bg-transparent"
        data-demo-id="org-structure-editor-tab"
        dir={textDirection}
      >
        <div
          aria-label={t("Org Editor canvas")}
          className={cn(
            "absolute inset-0 select-none overflow-clip bg-canvas",
            editor.units.length > 0 && "cursor-grab active:cursor-grabbing",
          )}
          data-demo-id="org-editor-canvas"
          data-active-canvas-handle={
            dragState?.type === "canvasElement" ? dragState.handle.type : "none"
          }
          data-active-drag-type={dragState?.type ?? "none"}
          data-canvas-element-spatial-candidate-count={visibleCanvasElementQuery.candidateCount}
          data-grid-base-size={ORG_EDITOR_GRID_SIZE}
          data-grid-screen-size={canvasGridScreenSize}
          data-grid-size={canvasGridSize}
          data-spatial-candidate-count={visibleUnitQuery.candidateCount}
          data-viewport-x={renderedViewport.x}
          data-viewport-y={renderedViewport.y}
          onAuxClick={(event) => event.preventDefault()}
          onContextMenu={handleCanvasContextMenu}
          onPointerLeave={() => setCanvasAnchorHoverScreenPoint(null)}
          onPointerMove={handleCanvasPointerMove}
          onPointerDown={handleCanvasPointerDown}
          onPointerDownCapture={handleCanvasPointerDownCapture}
          ref={canvasRef}
          role="application"
          style={{
            backgroundImage:
              "radial-gradient(circle, color-mix(in oklab, var(--muted-foreground) 33%, transparent) 0.9px, transparent 1.2px)",
            backgroundPosition: `${renderedViewport.x - canvasGridScreenSize / 2}px ${renderedViewport.y - canvasGridScreenSize / 2}px`,
            backgroundSize: `${canvasGridScreenSize}px ${canvasGridScreenSize}px`,
          }}
        >
          <div
            className="absolute left-0 top-0"
            data-org-editor-rendered-unit-count={visibleUnits.length}
            data-org-editor-total-unit-count={editor.units.length}
            dir="ltr"
            ref={canvasWorldRef}
            style={
              {
                "--org-editor-canvas-ui-connector-offset": `${-10 / renderedViewport.scale}px`,
                "--org-editor-canvas-ui-connector-size": `${7 / renderedViewport.scale}px`,
                "--org-editor-canvas-ui-corner-offset": `${-4 / renderedViewport.scale}px`,
                "--org-editor-canvas-ui-corner-size": `${8 / renderedViewport.scale}px`,
                "--org-editor-canvas-ui-outline-offset": `${2 / renderedViewport.scale}px`,
                "--org-editor-canvas-ui-outline-width": `${1 / renderedViewport.scale}px`,
                "--org-editor-canvas-ui-rotate-offset": `${-22 / renderedViewport.scale}px`,
                "--org-editor-canvas-ui-rotate-size": `${18 / renderedViewport.scale}px`,
                "--org-editor-canvas-ui-side-offset": `${-6 / renderedViewport.scale}px`,
                "--org-editor-canvas-ui-side-size": `${12 / renderedViewport.scale}px`,
                transform: `translate(${renderedViewport.x}px, ${renderedViewport.y}px) scale(${renderedViewport.scale})`,
                transformOrigin: "0 0",
              } as CSSProperties
            }
          >
            <OrgEditorConnectionsLayer
              connectionDragPath={connectionDragPath}
              distributionConnections={distributionConnections}
              distributionStyle={distributionStyles.assigned}
              layoutMode={editor.layoutMode}
              visibleConnections={visibleConnectionUnits}
            />
            {renderCanvasElementLayer("behindUnits")}
            {visibleUnits.map((unit) => (
              <MemoizedOrgEditorNode
                canAddChild={can("unit.create", { unitId: unit.id })}
                canConnect={canEditLayout}
                canEditNote={canEditLayout}
                canEditUnit={can("unit.update", { unitId: unit.id })}
                employeeDisplayLayouts={
                  employeeRowGeometryByUnitId.get(unit.id)?.layouts ??
                  EMPTY_EMPLOYEE_DISPLAY_LAYOUTS
                }
                employeeDisplayFormat={store.employeeDisplayFormats.editor}
                employeeDisplayLineGap={store.employeeDisplayLineGaps.editor}
                viewSettings={viewSettings}
                distributionStyles={distributionStyles}
                distributionEnabledUnitIds={distributionModeUnitIdSet}
                distributionUnitIdsByEmployeeId={distributionUnitIdsByEmployeeId}
                placementUnitIdsByEmployeeId={
                  distributionModeUnitIdSet.has(unit.id)
                    ? distributionUnitIdsByEmployeeId
                    : ordinaryUnitIdsByEmployeeId
                }
                employeeById={employeeById}
                queryTokens={orgEditorSearchTokens}
                geometryRevision={unitGeometryRevision}
                isConnectionDropTarget={connectionDropTargetUnit?.id === unit.id}
                isCanvasArrowToolActive={activeCanvasTool === "arrow"}
                isEmployeeDropTarget={
                  employeeDropTarget?.id === unit.id || staffingSlotDropTarget?.id === unit.id
                }
                key={unit.id}
                layoutMode={editor.layoutMode}
                onAddChild={openCreateChildUnit}
                onConnectionPointerDown={handleConnectionPointerDown}
                onEditUnit={openEditUnit}
                onOpenNote={(unit) => setNoteUnitId(unit.id)}
                onOpenEmployeePlacements={(sourceUnitId, employeeId) =>
                  setPlacementTarget({ employeeId, sourceUnitId })
                }
                onEmployeeContextMenu={handleEmployeeContextMenu}
                onEmployeePointerDown={handleEmployeePointerDown}
                onStaffingSlotContextMenu={handleStaffingSlotContextMenu}
                onStaffingSlotPointerDown={handleStaffingSlotPointerDown}
                onUnitContextMenu={handleUnitContextMenu}
                onUnitDoubleClick={handleUnitDoubleClick}
                onUnitPointerDown={handleUnitPointerDown}
                selectedItemKeySet={selectedItemKeySet}
                staffingSlotTagsById={staffingSlotTagsById}
                summary={
                  employeeSummaryByUnitId.get(unit.id) ?? {
                    directEmployeeCount: unit.employeeIds.length,
                    directStaffingSlotCount: unit.staffingSlots.length,
                    hasChildUnits: false,
                    totalEmployeeCount: unit.employeeIds.length,
                    totalStaffingSlotCount: unit.staffingSlots.length,
                  }
                }
                tagSummary={unitTagSummaryByUnitId.get(unit.id) ?? []}
                textDirection={textDirection}
                unit={unit}
                visibleWorldRect={visibleWorldRect}
              />
            ))}
            {renderCanvasElementLayer("aboveUnits")}
            {selectedCanvasElementIds.size > 1 && selectedCanvasElementBounds && (
              <OrgEditorCanvasGroupFrame
                bounds={selectedCanvasElementBounds}
                onHandlePointerDown={(event, handle) => {
                  const element = selectedCanvasElements[0];
                  if (element) handleCanvasElementHandlePointerDown(event, element, handle);
                }}
              />
            )}
            {activeCanvasAnchorTarget && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute z-50 rounded-sm border border-signal bg-signal/5"
                  data-canvas-anchor-target-outline={activeCanvasAnchorTarget.ownerKey}
                  style={{
                    borderWidth: canvasUiMetric("outline-width", 1),
                    height: activeCanvasAnchorTarget.bounds.height,
                    left: activeCanvasAnchorTarget.bounds.x,
                    top: activeCanvasAnchorTarget.bounds.y,
                    transform: `rotate(${activeCanvasAnchorTarget.rotation}deg)`,
                    transformOrigin: "center",
                    width: activeCanvasAnchorTarget.bounds.width,
                  }}
                />
                {activeCanvasAnchorTarget.anchors.map((candidate) => {
                  const isNearest =
                    activeCanvasAnchorCandidate?.ref.anchorId === candidate.ref.anchorId;
                  return (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute z-[51] -translate-x-1/2 -translate-y-1/2 rounded-full border border-signal shadow-sm",
                        isNearest ? "bg-signal" : "bg-background",
                      )}
                      data-canvas-anchor-id={candidate.ref.anchorId}
                      data-canvas-snap-anchor={isNearest ? "true" : undefined}
                      data-canvas-target-anchor={activeCanvasAnchorTarget.ownerKey}
                      key={`${activeCanvasAnchorTarget.ownerKey}:${candidate.ref.anchorId}`}
                      style={{
                        borderWidth: canvasUiMetric("outline-width", 1),
                        height: canvasUiMetric("connector-size", 7),
                        left: candidate.point.x,
                        top: candidate.point.y,
                        width: canvasUiMetric("connector-size", 7),
                      }}
                    />
                  );
                })}
              </>
            )}
          </div>
          {editor.units.length === 0 &&
            editor.canvasElements.length === 0 &&
            activeCanvasTool === "select" && (
              <div className="absolute inset-0 z-20 flex">
                <TopLevelEmptyState
                  action={
                    can("unit.create") || can("employee.create") ? (
                      <Button
                        aria-label={t("Add to empty canvas")}
                        data-demo-id="org-editor-empty-canvas-add"
                        onClick={handleEmptyCanvasAddClick}
                        onPointerDown={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                        }}
                        type="button"
                      >
                        <HiOutlinePlus />
                        {t("Add to canvas")}
                      </Button>
                    ) : null
                  }
                  description={t("Add a Team or Employees to begin arranging the structure.")}
                  icon={<HiOutlineBuildingOffice2 className="size-6" />}
                  title={t("The structure does not have any Units yet")}
                />
              </div>
            )}
          {selectionRect && (
            <div
              className="pointer-events-none fixed z-20 rounded-md border border-signal bg-accent/45"
              data-org-editor-selection-rect
              style={{
                height: selectionRect.height,
                left: selectionRect.x,
                top: selectionRect.y,
                width: selectionRect.width,
              }}
            />
          )}
          {employeeDragPreview && (
            <OrgEditorEmployeeDragPreview
              count={employeeDragPreview.count}
              employee={employeeDragPreview.employee}
              point={employeeDragPreview.point}
            />
          )}
          {contextMenu?.type === "canvas" && (
            <OrgEditorFloatingMenu point={contextMenu.screenPoint}>
              {can("unit.create") && (
                <OrgEditorMenuButton
                  onClick={() => {
                    openCreateUnit(contextMenu.canvasPoint);
                  }}
                >
                  <HiOutlinePlus />
                  {t("Add Unit")}
                </OrgEditorMenuButton>
              )}
              {can("unit.create") && can("employee.assignments.update") && (
                <OrgEditorMenuButton
                  onClick={() => {
                    setAddEmployeesTarget({
                      point: contextMenu.canvasPoint,
                      type: "newUnit",
                    });
                    setContextMenu(null);
                  }}
                >
                  <HiOutlineUserPlus />
                  {t("Add Employees")}
                </OrgEditorMenuButton>
              )}
              {can("employee.create") &&
                can("employee.assignments.update") &&
                can("unit.create") && (
                  <OrgEditorMenuButton
                    dataDemoId="org-editor-create-employee-canvas-action"
                    onClick={() => openCreateEmployeeAtPoint(contextMenu.canvasPoint)}
                  >
                    <HiOutlineUserPlus />
                    {t("Create Employee")}
                  </OrgEditorMenuButton>
                )}
              {canEditLayout && editor.canPaste && (
                <>
                  <span className="my-1 h-px bg-border" />
                  <OrgEditorMenuButton
                    onClick={() => {
                      editor.pasteAt(contextMenu.canvasPoint);
                      setContextMenu(null);
                    }}
                  >
                    <HiOutlineClipboard />
                    {pasteContextMenuLabel}
                  </OrgEditorMenuButton>
                </>
              )}
            </OrgEditorFloatingMenu>
          )}
          {canEditLayout && contextMenu?.type === "elements" && (
            <OrgEditorFloatingMenu point={contextMenu.screenPoint}>
              {(
                [
                  ["back", "Send to back"],
                  ["front", "Bring to front"],
                ] as const
              ).map(([direction, label]) => (
                <OrgEditorMenuButton
                  key={direction}
                  onClick={() => {
                    editor.reorderCanvasElements(contextMenu.elementIds, direction);
                    setContextMenu(null);
                  }}
                >
                  <HiOutlineQueueList
                    className={direction === "front" ? "rotate-180" : undefined}
                  />
                  {t(label)}
                </OrgEditorMenuButton>
              ))}
              <span className="my-1 h-px bg-border" />
              <OrgEditorMenuButton
                onClick={() => {
                  editor.setSelectedItems(
                    contextMenu.elementIds.map((elementId) => ({
                      elementId,
                      type: "element" as const,
                    })),
                  );
                  editor.duplicateSelectedCanvasElements();
                  setContextMenu(null);
                }}
              >
                <HiOutlineDocumentDuplicate />
                {t("Duplicate")}
              </OrgEditorMenuButton>
              <OrgEditorMenuButton
                onClick={() => {
                  editor.setSelectedItems(
                    contextMenu.elementIds.map((elementId) => ({
                      elementId,
                      type: "element" as const,
                    })),
                  );
                  store.deleteEditorSelection();
                  setContextMenu(null);
                }}
                variant="destructive"
              >
                <HiOutlineTrash />
                {t("Delete")}
              </OrgEditorMenuButton>
            </OrgEditorFloatingMenu>
          )}
          {contextMenu?.type === "employees" && (
            <OrgEditorFloatingMenu point={contextMenu.screenPoint}>
              {can("unit.boss.assign", { unitId: contextMenu.unitId }) && (
                <OrgEditorMenuButton
                  disabled={contextEmployeeUnit?.bossEmployeeId === contextMenu.employeeId}
                  onClick={() => {
                    editor.setUnitBoss(contextMenu.unitId, contextMenu.employeeId);
                    setContextMenu(null);
                  }}
                >
                  <HiOutlineUserGroup />
                  {t("Make boss")}
                </OrgEditorMenuButton>
              )}
              {can("unit.boss.assign", { unitId: contextMenu.unitId }) &&
                contextEmployeeUnit?.bossEmployeeId === contextMenu.employeeId && (
                  <OrgEditorMenuButton
                    onClick={() => {
                      editor.setUnitBoss(contextMenu.unitId, null);
                      setContextMenu(null);
                    }}
                  >
                    <HiOutlineUserMinus />
                    {t("Remove boss")}
                  </OrgEditorMenuButton>
                )}
              {contextEmployee && (
                <>
                  <span className="my-1 h-px bg-border" />
                  {can("tag.assign", {
                    employeeId: contextMenu.employeeId,
                    unitId: contextMenu.unitId,
                  }) && (
                    <OrgEditorEmployeeTagSubmenu
                      employees={contextTagEmployees}
                      onApply={(updates) => {
                        store.updateEmployeeTagsFromEditor(updates);
                      }}
                      tagOptions={tagOptions}
                    />
                  )}
                  {can("employee.update", {
                    employeeId: contextMenu.employeeId,
                    unitId: contextMenu.unitId,
                  }) && (
                    <OrgEditorMenuButton
                      dataDemoId="org-editor-edit-employee-action"
                      onClick={() => {
                        setEmployeeDialogState({
                          contextUnitId: contextMenu.unitId,
                          employee: contextEmployee,
                          initialUnitIds: [],
                        });
                        setContextMenu(null);
                      }}
                    >
                      <HiOutlinePencilSquare />
                      {t("Edit")}
                    </OrgEditorMenuButton>
                  )}
                </>
              )}
              {contextEmployeeUnit?.liveFilter === null && (
                <>
                  <span className="my-1 h-px bg-border" />
                  <OrgEditorMenuButton
                    onClick={() => {
                      copyEditorSelection();
                      setContextMenu(null);
                    }}
                  >
                    <HiOutlineDocumentDuplicate />
                    {selectedEmployeeCount > 1 ? t("Copy Employees") : t("Copy")}
                  </OrgEditorMenuButton>
                  {can("employee.assignments.update", { unitId: contextMenu.unitId }) && (
                    <OrgEditorMenuButton
                      onClick={() => {
                        store.deleteEditorSelection();
                        setContextMenu(null);
                      }}
                      variant="destructive"
                    >
                      <HiOutlineTrash />
                      {selectedEmployeeCount > 1 ? t("Delete Employees") : t("Delete")}
                    </OrgEditorMenuButton>
                  )}
                </>
              )}
              {contextEmployee && (
                <span className="max-w-60 truncate px-2 pb-1 pt-1.5 text-xs text-muted-foreground">
                  {contextEmployee.fullName}
                </span>
              )}
            </OrgEditorFloatingMenu>
          )}
          {contextMenu?.type === "staffingSlot" && contextStaffingSlot && (
            <OrgEditorFloatingMenu point={contextMenu.screenPoint}>
              {can("staffingSlot.update", { slotId: contextStaffingSlot.id }) && (
                <OrgEditorMenuButton
                  dataDemoId="org-editor-edit-staffing-slot-action"
                  onClick={() => {
                    setStaffingSlotDialog({
                      staffingSlotId: contextMenu.staffingSlotId,
                      unitId: contextMenu.unitId,
                    });
                    setContextMenu(null);
                  }}
                >
                  <HiOutlinePencilSquare />
                  {t("Edit")}
                </OrgEditorMenuButton>
              )}
              <span className="my-1 h-px bg-border" />
              {can("staffingSlot.delete", { unitId: contextMenu.unitId }) && (
                <OrgEditorMenuButton
                  onClick={() => {
                    editor.deleteStaffingSlot(contextMenu.unitId, contextMenu.staffingSlotId);
                    setContextMenu(null);
                  }}
                  variant="destructive"
                >
                  <HiOutlineTrash />
                  {t("Delete")}
                </OrgEditorMenuButton>
              )}
              <span className="max-w-60 truncate px-2 pb-1 pt-1.5 text-xs text-muted-foreground">
                {contextStaffingSlot.name ?? t("Staffing slot")}
              </span>
            </OrgEditorFloatingMenu>
          )}
          {contextMenu?.type === "units" && (
            <OrgEditorFloatingMenu point={contextMenu.screenPoint}>
              {contextMenu.unitIds.length === 1 && (
                <>
                  {contextMenuSingleUnit &&
                    can("unit.create", { unitId: contextMenuSingleUnit.id }) && (
                      <OrgEditorMenuButton
                        onClick={() => {
                          const [unitId] = contextMenu.unitIds;
                          if (unitId) openCreateChildUnit(unitId);
                          setContextMenu(null);
                        }}
                      >
                        <HiOutlinePlus />
                        {t("Add child Unit")}
                      </OrgEditorMenuButton>
                    )}
                  {contextMenuSingleUnit &&
                    can("unit.update", { unitId: contextMenuSingleUnit.id }) && (
                      <OrgEditorMenuButton
                        dataDemoId="org-editor-edit-unit-action"
                        onClick={() => openEditUnit(contextMenuSingleUnit)}
                      >
                        <HiOutlinePencilSquare />
                        {t("Edit Unit")}
                      </OrgEditorMenuButton>
                    )}
                  {contextMenuSingleUnit?.liveFilter === null &&
                    can("employee.create") &&
                    can("employee.assignments.update", {
                      unitId: contextMenuSingleUnit.id,
                    }) && (
                      <OrgEditorMenuButton
                        dataDemoId="org-editor-create-employee-action"
                        onClick={() => {
                          const [unitId] = contextMenu.unitIds;
                          if (unitId) {
                            openCreateEmployeeForUnits([unitId]);
                          }
                          setContextMenu(null);
                        }}
                      >
                        <HiOutlineUserPlus />
                        {t("Create Employee")}
                      </OrgEditorMenuButton>
                    )}
                  {contextMenuSingleUnit &&
                    can("staffingSlot.create", { unitId: contextMenuSingleUnit.id }) && (
                      <OrgEditorMenuButton
                        dataDemoId="org-editor-add-staffing-slot-action"
                        onClick={() => {
                          const [unitId] = contextMenu.unitIds;
                          if (unitId) {
                            setStaffingSlotDialog({ staffingSlotId: null, unitId });
                          }
                          setContextMenu(null);
                        }}
                      >
                        <HiOutlineUserPlus />
                        {t("Add Staffing slot")}
                      </OrgEditorMenuButton>
                    )}
                </>
              )}
              <OrgEditorDistributionScopeSubmenu
                enabledUnitIds={editor.distributionModeUnitIds}
                onChange={(unitIds) => {
                  editor.setDistributionModeUnitIds(unitIds);
                  setContextMenu(null);
                }}
                selectedUnitIds={contextMenu.unitIds}
                units={editor.units}
              />
              <span className="my-1 h-px bg-border" />
              {canEditLayout && (
                <OrgEditorMenuButton
                  onClick={() => {
                    editor.setUnitsCollapsed(contextMenu.unitIds, true, {
                      includeDescendants: true,
                    });
                    setContextMenu(null);
                  }}
                >
                  <HiOutlineMinus />
                  {t("Collapse")}
                </OrgEditorMenuButton>
              )}
              {canEditLayout && (
                <OrgEditorMenuButton
                  onClick={() => {
                    editor.setUnitsCollapsed(contextMenu.unitIds, false, {
                      includeDescendants: true,
                    });
                    setContextMenu(null);
                  }}
                >
                  <HiOutlinePlus />
                  {t("Expand")}
                </OrgEditorMenuButton>
              )}
              <span className="my-1 h-px bg-border" />
              <OrgEditorMenuButton
                onClick={() => {
                  copyEditorSelection();
                  setContextMenu(null);
                }}
              >
                <HiOutlineDocumentDuplicate />
                {selectedUnitCount > 1 ? t("Copy Units") : t("Copy")}
              </OrgEditorMenuButton>
              {contextMenuSingleUnit && canExportImage && (
                <>
                  <span className="my-1 h-px bg-border" />
                  <OrgEditorMenuButton
                    dataDemoId="org-editor-export-action"
                    onClick={() => {
                      setExportUnitId(contextMenuSingleUnit.id);
                      setContextMenu(null);
                    }}
                  >
                    <HiOutlineArrowDownTray />
                    {t("Export")}
                  </OrgEditorMenuButton>
                </>
              )}
              <span className="max-w-60 truncate px-2 pb-1 pt-1.5 text-xs text-muted-foreground">
                {countText("units", {
                  count: selectedUnitCount || contextMenu.unitIds.length,
                })}
              </span>
            </OrgEditorFloatingMenu>
          )}
        </div>

        <div className="absolute start-3 top-3 z-30 max-w-[calc(100%-1.5rem)] min-w-0">
          <div
            className={ORG_EDITOR_TOOLBAR_SURFACE_CLASS_NAME}
            data-demo-id="org-editor-view-actions"
          >
            <OrgViewToolbar
              activeViewId={store.activeOrgViewId}
              canCreate={canCreateView}
              canDelete={canDeleteView}
              canRename={canUpdateView}
              canUpdateSettings={canEditLayout}
              settings={viewSettings}
              tags={store.tagDefinitions}
              onSettingsChange={editor.setViewSettings}
              onCreate={store.createOrgView}
              onDelete={store.deleteOrgView}
              onRename={store.renameOrgView}
              onSelect={store.selectOrgView}
              views={store.orgViewList}
            />
          </div>
        </div>

        <div
          className={cn(
            "absolute end-3 top-16 z-30 flex max-w-[calc(100%-1.5rem)] items-stretch justify-end gap-1 @[40rem]/editor:top-3",
            ORG_EDITOR_TOOLBAR_SURFACE_CLASS_NAME,
          )}
          data-demo-id="org-editor-actions"
        >
          {editor.units.length > 0 && (
            <>
              <OrgEditorSearchControl
                onOpenChange={(nextSearchOpen) =>
                  store.setEditorUi({
                    searchOpen: nextSearchOpen,
                    ...(nextSearchOpen ? {} : { searchQuery: "" }),
                  })
                }
                onQueryChange={(searchQuery) => store.setEditorUi({ searchQuery })}
                onSelectResult={selectOrgEditorSearchResult}
                open={searchOpen}
                query={searchQuery}
                queryTokens={orgEditorSearchTokens}
                results={orgEditorSearchResults}
              />
              {canEditLayout && (
                <OrgEditorLayoutDirection
                  layoutMode={editor.layoutMode}
                  onSelect={(mode) =>
                    selectedUnitCount >= 2
                      ? editor.applyLayoutToUnits(selectedUnitIds, mode)
                      : editor.applyLayout(mode)
                  }
                />
              )}
              {canEditLayout && (
                <OrgEditorToolbarButton
                  ariaLabel={toggleAllUnitsLabel}
                  dataDemoId="org-editor-toggle-all-units-button"
                  onClick={() =>
                    editor.setUnitsCollapsed(
                      editor.units.map((unit) => unit.id),
                      !hasCollapsedUnits,
                    )
                  }
                  title={toggleAllUnitsLabel}
                >
                  {hasCollapsedUnits ? (
                    <HiOutlineArrowsPointingOut />
                  ) : (
                    <HiOutlineArrowsPointingIn />
                  )}
                  <span className="@max-[60rem]/editor:sr-only">{toggleAllUnitsLabel}</span>
                </OrgEditorToolbarButton>
              )}
            </>
          )}
          {canExportImage && (
            <OrgEditorToolbarButton
              dataDemoId="org-editor-view-image-export-action"
              onClick={() => setViewImageExportOpen(true)}
              title={t("Export View image")}
            >
              <HiOutlineArrowDownTray />
              <span className="@max-[60rem]/editor:sr-only">{t("Export image")}</span>
            </OrgEditorToolbarButton>
          )}
        </div>

        <div
          className="pointer-events-none absolute inset-x-3 bottom-3 z-30 grid grid-cols-1 items-end gap-2 @[54rem]/editor:grid-cols-[1fr_13rem_1fr] @[54rem]/editor:grid-rows-[auto_auto]"
          data-demo-id="org-editor-bottom-controls"
        >
          {(editor.units.length > 0 || editor.canvasElements.length > 0) && (
            <div
              className={cn(
                "pointer-events-auto flex items-center gap-1 max-w-full justify-self-start overflow-x-auto @[54rem]/editor:col-start-1 @[54rem]/editor:row-start-2",
                ORG_EDITOR_TOOLBAR_SURFACE_CLASS_NAME,
              )}
              data-demo-id="org-editor-viewport-actions"
            >
              <div data-demo-id="org-editor-history-actions">
                <OrgEditorHistoryToolbar
                  canRedo={editor.canRedo}
                  canUndo={editor.canUndo}
                  onRedo={editor.redo}
                  onUndo={editor.undo}
                />
              </div>
              <OrgEditorToolbarButton
                ariaLabel={t("Zoom out")}
                onClick={() =>
                  zoomAt(
                    { x: window.innerWidth / 2, y: window.innerHeight / 2 },
                    clamp(
                      renderViewportRef.current.scale * 0.9,
                      MIN_CANVAS_SCALE,
                      MAX_CANVAS_SCALE,
                    ),
                  )
                }
                title={t("Zoom out")}
              >
                <HiOutlineMinus />
              </OrgEditorToolbarButton>
              <OrgEditorToolbarButton
                ariaLabel={t("Zoom in")}
                onClick={() =>
                  zoomAt(
                    { x: window.innerWidth / 2, y: window.innerHeight / 2 },
                    clamp(
                      renderViewportRef.current.scale * 1.1,
                      MIN_CANVAS_SCALE,
                      MAX_CANVAS_SCALE,
                    ),
                  )
                }
                title={t("Zoom in")}
              >
                <HiOutlinePlus />
              </OrgEditorToolbarButton>
              <OrgEditorToolbarButton
                ariaLabel={t("Reset zoom")}
                dataDemoId="org-editor-reset-zoom-button"
                onClick={resetViewportScale}
                title={t("Reset zoom")}
              >
                <HiOutlineMagnifyingGlass />
                <span ref={viewportZoomLabelRef}>{Math.round(renderedViewport.scale * 100)}%</span>
              </OrgEditorToolbarButton>
              <OrgEditorToolbarButton
                ariaLabel={t("Focus the primary Unit")}
                dataDemoId="org-editor-focus-primary-unit-button"
                disabled={!primaryRootUnit}
                onClick={focusPrimaryRootUnit}
                title={t("Focus the primary Unit")}
              >
                <HiOutlineViewfinderCircle />
              </OrgEditorToolbarButton>
            </div>
          )}
          <div className="pointer-events-auto flex w-52 min-w-0 flex-col items-center gap-1 justify-self-center @[54rem]/editor:col-start-2 @[54rem]/editor:row-span-2 @[54rem]/editor:row-start-1">
            {canvasToolError && (
              <p
                className="w-max max-w-[min(24rem,calc(100cqw-1.5rem))] rounded-md border border-destructive/30 bg-background/95 px-3 py-2 text-xs text-destructive shadow"
                role="alert"
              >
                {canvasToolError}
              </p>
            )}
            {canEditLayout && (
              <OrgEditorCanvasToolbar
                activeTool={activeCanvasTool}
                editingTextDraft={editingCanvasRichTextDraft}
                onImage={() => {
                  imageInputRef.current?.click();
                  setActiveCanvasTool("select");
                }}
                onPropertyInteractionStart={() => {
                  editingCanvasPropertyInteractionRef.current = true;
                }}
                onToolChange={(tool) => {
                  if (editingCanvasElementIdRef.current) finishCanvasTextEditing();
                  if (tool !== "select") editor.clearSelection();
                  setCanvasAnchorHoverScreenPoint(null);
                  setContextMenu(null);
                  setActiveCanvasTool(tool);
                  setCanvasToolError(null);
                }}
                onTextTypographyChange={updateCanvasTextTypography}
                onUpdate={(update) =>
                  editor.updateCanvasElements(selectedCanvasElementIds, (element) =>
                    fitCanvasTextElementHeight(update(element)),
                  )
                }
                selectedElements={selectedCanvasElements}
              />
            )}
          </div>
        </div>
        <input
          accept="image/png,image/jpeg,image/webp"
          aria-label={t("Choose canvas image")}
          className="sr-only"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void insertCanvasImageFile(file);
            else setActiveCanvasTool("select");
          }}
          ref={imageInputRef}
          type="file"
        />
      </section>
      {unitDialog && units && (
        <UnitDialog
          editorUnits={editor.units}
          initialUnit={editedUnit}
          onOpenChange={(open) => !open && setUnitDialog(null)}
          onSave={(configuration) => {
            if (editedUnit) {
              editor.configureUnit(editedUnit.id, configuration);
              return;
            }

            editor.addConfiguredUnit({
              configuration,
              parentId: unitDialog.parentId,
              x: unitDialog.point.x - getOrgEditorUnitWidth({ name: configuration.name }) / 2,
              y: unitDialog.point.y - 80,
            });
          }}
          open
          parentName={unitDialogParentName}
          structure={units}
        />
      )}
      <AddEmployeesDialog
        employeeSearchDocumentByEmployeeId={employeeSearchDocumentByEmployeeId}
        employeeUnitMembershipsByEmployeeId={employeeUnitMembershipsByEmployeeId}
        employees={availableEmployees}
        onAdd={(employeeIds) => {
          if (addEmployeesTarget?.type === "newUnit") {
            const unitName = t("Employees");
            const unitId = editor.addUnit({
              name: unitName,
              x: addEmployeesTarget.point.x - getOrgEditorUnitWidth({ name: unitName }) / 2,
              y: addEmployeesTarget.point.y - 80,
            });

            addEmployeeSourcesToUnit(unitId, employeeIds);
          }
        }}
        {...(addEmployeesTarget?.type === "newUnit"
          ? {
              onCreate: () => openCreateEmployeeAtPoint(addEmployeesTarget.point),
            }
          : {})}
        onOpenChange={(open) => {
          if (!open) setAddEmployeesTarget(null);
        }}
        open={Boolean(addEmployeesTarget)}
        positionOptions={positionOptions}
        tagOptions={tagOptions}
        unitContextsByEmployeeId={employeeUnitContextsByEmployeeId}
        units={activeEditorStructure ?? units}
      />
      {staffingSlotDialog && (
        <StaffingSlotDialog
          onOpenChange={(open) => !open && setStaffingSlotDialog(null)}
          staffingSlot={editedStaffingSlot}
          unitId={staffingSlotDialog.unitId}
        />
      )}
      {employeeDialogState && (
        <EmployeeDialog
          canAssignTags={
            employeeDialogState.contextUnitId
              ? can("tag.assign", {
                  employeeId: employeeDialogState.employee?.id ?? null,
                  unitId: employeeDialogState.contextUnitId,
                })
              : can("tag.assign", { employeeId: employeeDialogState.employee?.id ?? null })
          }
          canEditAssignments={
            employeeDialogState.contextUnitId
              ? can("employee.assignments.update", {
                  employeeId: employeeDialogState.employee?.id ?? null,
                  unitId: employeeDialogState.contextUnitId,
                })
              : can("employee.assignments.update", {
                  employeeId: employeeDialogState.employee?.id ?? null,
                })
          }
          canEditFields={
            employeeDialogState.employee
              ? employeeDialogState.contextUnitId
                ? can("employee.update", {
                    employeeId: employeeDialogState.employee.id,
                    unitId: employeeDialogState.contextUnitId,
                  })
                : can("employee.update", { employeeId: employeeDialogState.employee.id })
              : true
          }
          employee={employeeDialogState.employee}
          initialUnitIds={employeeDialogState.initialUnitIds}
          mode="editor"
          onOpenChange={(open) => !open && setEmployeeDialogState(null)}
          onSave={(fields, assignments, customOptionDrafts) => {
            if (!employeeDialogState.employee) {
              store.createEmployee(fields, assignments, store.activeOrgViewId, customOptionDrafts);
            } else {
              store.updateEmployee(
                employeeDialogState.employee.id,
                fields,
                assignments,
                store.activeOrgViewId,
                customOptionDrafts,
              );
            }
          }}
          open={Boolean(employeeDialogState)}
          tagOptions={tagOptions}
          units={editor.units}
        />
      )}
      <OrgEditorExportDialog
        employeeById={employeeById}
        imageSource={imageExportSource}
        onOpenChange={(open) => {
          if (!open) setExportUnitId(null);
        }}
        open={Boolean(exportUnit)}
        sourceIndex={sourceIndex}
        unit={exportUnit}
        units={displayUnits}
      />
      <OrgEditorViewImageExportDialog
        onOpenChange={setViewImageExportOpen}
        open={viewImageExportOpen}
        source={imageExportSource}
        viewName={store.activeOrgView?.name ?? "Org Tools"}
      />

      {noteUnit && (
        <UnitNoteDialog
          onOpenChange={(open) => !open && setNoteUnitId(null)}
          onSave={(unitId, source) => editor.setUnitNoteMarkdown(unitId, source)}
          open
          unit={noteUnit}
        />
      )}
      {placementTarget && placementEmployee && placementUnits.length >= 2 && (
        <EmployeePlacementDialog
          employee={placementEmployee}
          onLocate={(unitId) => {
            setPlacementTarget(null);
            focusEmployeeOccurrence(unitId, placementEmployee.id);
          }}
          onOpenChange={(open) => !open && setPlacementTarget(null)}
          open
          sourceUnitId={placementTarget.sourceUnitId}
          textDirection={textDirection}
          units={placementUnits}
        />
      )}
    </>
  );
});
