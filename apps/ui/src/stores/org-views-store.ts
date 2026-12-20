import type {
  EmployeeId,
  EmployeeLiveFilterRule,
  OrgEditorCanvasElement,
  OrgEditorState,
  OrgToolsViewDocument,
  OrgToolsViewUiState,
  TagId,
  UnitId,
  ViewId,
} from "@org-tools/types";
import { makeAutoObservable, observableRef, observableShallow } from "mobx";

import { LocalizedError, uiMessage } from "@/i18n/messages";
import { createUuid } from "@/lib/employee-data";
import { cloneEmployeeLiveFilterRule } from "@/lib/live-unit-filter";
import { createDefaultOrgEditorState, createOrgEditorUnitId } from "@/lib/org-editor";
import {
  cloneOrgEditorCanvasElement,
  detachOrgEditorCanvasElementTargets,
  remapOrgEditorAnchorRef,
} from "@/lib/org-editor-canvas";
import { normalizeSearchValue } from "@/lib/search-index";
import {
  type OrgEditorClipboard,
  type OrgEditorClipboardController,
  OrgEditorStore,
} from "@/stores/org-editor-store";

export type NewOrgViewSource = { type: "blank" } | { type: "copy"; viewId: ViewId };

type OrgViewRecord = {
  [K in OrgToolsViewDocument["kind"]]: Omit<
    Extract<OrgToolsViewDocument, { kind: K }>,
    "structure"
  >;
}[OrgToolsViewDocument["kind"]];

const normalizeViewName = (name: string) => name.normalize("NFKC").trim().replace(/\s+/gu, " ");

const cloneStateWithRemappedUnits = (state: OrgEditorState): OrgEditorState => {
  const unitIdMap = new Map<UnitId, UnitId>(
    state.units.map((unit) => [unit.id, createOrgEditorUnitId()]),
  );
  const elementIdMap = new Map(
    state.canvasElements.map((element) => [element.id, createUuid()] as const),
  );
  const staffingSlotIdMap = new Map(
    state.units.flatMap((unit) =>
      unit.staffingSlots.map((position) => [position.id, createUuid()] as const),
    ),
  );
  const remapElement = (source: OrgEditorCanvasElement): OrgEditorCanvasElement => {
    const element = cloneOrgEditorCanvasElement(source);
    const id = elementIdMap.get(source.id) ?? source.id;
    if (element.type === "arrow") {
      const remapEndpoint = (endpoint: typeof element.start) => {
        if (!endpoint.attachment) return endpoint;
        const target = remapOrgEditorAnchorRef(
          endpoint.attachment.target,
          unitIdMap,
          elementIdMap,
          false,
          staffingSlotIdMap,
        );
        return { ...endpoint, attachment: target ? { ...endpoint.attachment, target } : null };
      };
      return {
        ...element,
        end: remapEndpoint(element.end),
        id,
        start: remapEndpoint(element.start),
      };
    }
    if (!element.attachment) return { ...element, id };
    const target = remapOrgEditorAnchorRef(
      element.attachment.target,
      unitIdMap,
      elementIdMap,
      false,
      staffingSlotIdMap,
    );
    return { ...element, attachment: target ? { ...element.attachment, target } : null, id };
  };

  return {
    canvasElements: state.canvasElements.map(remapElement),
    distributionModeUnitIds: state.distributionModeUnitIds.flatMap((unitId) => {
      const nextUnitId = unitIdMap.get(unitId);
      return nextUnitId ? [nextUnitId] : [];
    }),
    layoutMode: state.layoutMode,
    settings: { ...state.settings },
    selectedItems: [],
    units: state.units.map((unit) => ({
      ...unit,
      bossEmployeeId: unit.bossEmployeeId,
      employeeIds: [...unit.employeeIds],
      employeePositions: unit.employeePositions.map((position) => ({ ...position })),
      id: unitIdMap.get(unit.id) ?? unit.id,
      liveFilter: unit.liveFilter
        ? {
            ...cloneEmployeeLiveFilterRule(unit.liveFilter),
            selectedUnitIds: unit.liveFilter.selectedUnitIds.flatMap((unitId) => {
              const nextUnitId = unitIdMap.get(unitId);
              return nextUnitId ? [nextUnitId] : [];
            }),
          }
        : null,
      staffingSlots: unit.staffingSlots.map((position) => ({
        ...position,
        id: staffingSlotIdMap.get(position.id) ?? createUuid(),
        tags: position.tags.map((tag) => ({ ...tag })),
      })),
      parentId: unit.parentId === null ? null : (unitIdMap.get(unit.parentId) ?? null),
    })),
    viewport: { ...state.viewport },
  };
};

export class OrgViewsStore {
  viewRecords: OrgViewRecord[] = [];
  editorByViewId = new Map<ViewId, OrgEditorStore>();
  documentRevisionByViewId = new Map<ViewId, number>();
  activeViewId: ViewId = "";
  clipboard: OrgEditorClipboard | null = null;
  readonly onViewDocumentChange: (viewId: ViewId, kind: "custom" | "system") => void;
  readonly clipboardController: OrgEditorClipboardController;
  private isLoading = false;

  constructor(onViewDocumentChange: (viewId: ViewId, kind: "custom" | "system") => void) {
    this.onViewDocumentChange = onViewDocumentChange;
    this.clipboardController = {
      get: () => this.clipboard,
      set: (clipboard) => {
        this.clipboard = clipboard;
      },
    };
    makeAutoObservable(
      this,
      {
        clipboard: observableRef,
        clipboardController: false,
        documentRevisionByViewId: observableShallow,
        editorByViewId: observableShallow,
        onViewDocumentChange: false,
        viewRecords: observableShallow,
      },
      { autoBind: true },
    );
  }

  get views() {
    return this.viewRecords;
  }

  get activeView() {
    return (
      this.viewRecords.find((view) => view.id === this.activeViewId) ?? this.systemView ?? null
    );
  }

  get systemView() {
    return this.viewRecords.find((view) => view.kind === "system") ?? null;
  }

  get activeEditor() {
    return this.activeView ? (this.editorByViewId.get(this.activeView.id) ?? null) : null;
  }

  get systemEditor() {
    return this.systemView ? (this.editorByViewId.get(this.systemView.id) ?? null) : null;
  }

  load(
    views: readonly OrgToolsViewDocument[],
    viewUiStates: readonly OrgToolsViewUiState[],
    activeViewId: ViewId,
  ): void {
    const uiByViewId = new Map(viewUiStates.map((viewUi) => [viewUi.viewId, viewUi]));
    this.clipboard = null;
    this.isLoading = true;
    try {
      this.viewRecords = views.map(({ structure: _structure, ...view }) => ({ ...view }));
      this.editorByViewId = new Map();
      this.documentRevisionByViewId = new Map();
      for (const view of views) {
        const editor = new OrgEditorStore(
          () => this.handleDocumentChange(view.id, view.kind),
          this.clipboardController,
          view.id,
        );
        const viewUi = uiByViewId.get(view.id);
        editor.loadState({
          canvasElements: view.structure.canvasElements,
          distributionModeUnitIds: viewUi?.distributionModeUnitIds ?? [],
          layoutMode: view.structure.layoutMode,
          settings: view.structure.settings,
          selectedItems: viewUi?.selectedItems ?? [],
          units: view.structure.units,
          viewport: viewUi?.viewport ?? createDefaultOrgEditorState().viewport,
        });
        this.editorByViewId.set(view.id, editor);
        this.documentRevisionByViewId.set(view.id, 0);
      }
    } finally {
      this.isLoading = false;
    }
    this.activeViewId = this.editorByViewId.has(activeViewId)
      ? activeViewId
      : (this.systemView?.id ?? "");
  }

  selectView(viewId: ViewId): void {
    if (this.editorByViewId.has(viewId)) this.activeViewId = viewId;
  }

  createView(name: string, source: NewOrgViewSource): ViewId {
    const normalizedName = this.validateName(name);
    const now = new Date().toISOString();
    const id = createUuid();
    const sourceEditor = source.type === "copy" ? this.editorByViewId.get(source.viewId) : null;
    if (source.type === "copy" && !sourceEditor) {
      throw new LocalizedError(uiMessage("The source View is unavailable."));
    }
    const nextState = sourceEditor
      ? cloneStateWithRemappedUnits(sourceEditor.createState())
      : createDefaultOrgEditorState();
    const editor = new OrgEditorStore(
      () => this.handleDocumentChange(id, "custom"),
      this.clipboardController,
      id,
    );
    const record: OrgViewRecord = {
      createdAt: now,
      id,
      kind: "custom",
      name: normalizedName,
      updatedAt: now,
    };
    this.isLoading = true;
    try {
      editor.loadState(nextState);
      this.editorByViewId.set(id, editor);
      this.documentRevisionByViewId.set(id, 0);
      this.viewRecords = [...this.viewRecords, record];
      this.activeViewId = id;
    } finally {
      this.isLoading = false;
    }
    this.onViewDocumentChange(id, "custom");
    return id;
  }

  renameView(viewId: ViewId, name: string): void {
    if (this.viewRecords.find((view) => view.id === viewId)?.kind !== "custom") return;
    const normalizedName = this.validateName(name, viewId);
    const now = new Date().toISOString();
    this.viewRecords = this.viewRecords.map((view) =>
      view.id === viewId && view.kind === "custom"
        ? { ...view, name: normalizedName, updatedAt: now }
        : view,
    );
    this.onViewDocumentChange(viewId, "custom");
  }

  deleteView(viewId: ViewId): boolean {
    if (this.viewRecords.find((view) => view.id === viewId)?.kind !== "custom") return false;
    this.viewRecords = this.viewRecords.filter((view) => view.id !== viewId);
    this.editorByViewId.delete(viewId);
    this.documentRevisionByViewId.delete(viewId);
    if (this.activeViewId === viewId) this.activeViewId = this.systemView?.id ?? "";
    return true;
  }

  // Shallow observable rows are replaced on edit. Hold those references across a save.
  commandViews(): OrgToolsViewDocument[] {
    return this.viewRecords.map((view) => {
      const editor = this.editorByViewId.get(view.id);
      if (!editor) throw new Error("Missing View editor");
      const { canvasElements, settings, layoutMode, units } = editor;
      return { ...view, structure: { canvasElements, settings, layoutMode, units } };
    });
  }

  createState(): OrgToolsViewDocument[] {
    return this.viewRecords.map((view) => {
      const { canvasElements, settings, layoutMode, units } =
        this.editorByViewId.get(view.id)?.createState() ?? createDefaultOrgEditorState();
      return { ...view, structure: { canvasElements, settings, layoutMode, units } };
    });
  }

  createUiState(): OrgToolsViewUiState[] {
    return this.viewRecords.map((view) => {
      const editor = this.editorByViewId.get(view.id);
      return {
        distributionModeUnitIds: [...(editor?.distributionModeUnitIds ?? [])],
        selectedItems: editor?.selectedItems.map((item) => ({ ...item })) ?? [],
        viewId: view.id,
        viewport: { ...(editor?.viewport ?? createDefaultOrgEditorState().viewport) },
      };
    });
  }

  getDocumentRevision(viewId: ViewId): number {
    return this.documentRevisionByViewId.get(viewId) ?? 0;
  }

  markViewDocumentChanged(viewId: ViewId): void {
    if (!this.editorByViewId.has(viewId)) return;
    const now = new Date().toISOString();
    this.viewRecords = this.viewRecords.map((view) =>
      view.id === viewId ? { ...view, updatedAt: now } : view,
    );
    this.documentRevisionByViewId.set(viewId, this.getDocumentRevision(viewId) + 1);
  }

  forEachEditor(callback: (editor: OrgEditorStore, viewId: ViewId) => void): void {
    for (const [viewId, editor] of this.editorByViewId) callback(editor, viewId);
  }

  purgeClipboardEmployee(employeeId: EmployeeId): void {
    if (!this.clipboard) return;
    const removeEmployee = (employeeIds: EmployeeId[]) =>
      employeeIds.filter((currentEmployeeId) => currentEmployeeId !== employeeId);
    this.clipboard = {
      ...this.clipboard,
      canvasElements: this.clipboard.canvasElements.map((element) =>
        detachOrgEditorCanvasElementTargets(
          element,
          (target) => target.owner.type === "employee" && target.owner.employeeId === employeeId,
        ),
      ),
      employeeIds: removeEmployee(this.clipboard.employeeIds),
      resolvedEmployeeIdsByUnitId: new Map(
        [...this.clipboard.resolvedEmployeeIdsByUnitId].map(([unitId, employeeIds]) => [
          unitId,
          removeEmployee(employeeIds),
        ]),
      ),
      units: this.clipboard.units.map((unit) => ({
        ...unit,
        bossEmployeeId: unit.bossEmployeeId === employeeId ? null : unit.bossEmployeeId,
        employeeIds: removeEmployee(unit.employeeIds),
        employeePositions: unit.employeePositions.filter(
          (position) => position.employeeId !== employeeId,
        ),
      })),
    };
  }

  purgeClipboardStaffingSlotTag(tagId: TagId): void {
    if (!this.clipboard) return;
    this.clipboard = {
      ...this.clipboard,
      units: this.clipboard.units.map((unit) => ({
        ...unit,
        staffingSlots: unit.staffingSlots.map((position) => ({
          ...position,
          tags: position.tags.filter((tag) => tag.tagId !== tagId),
        })),
      })),
    };
  }

  materializeClipboardLiveUnits(
    dependsOnRemovedValue: (rule: EmployeeLiveFilterRule) => boolean,
  ): void {
    if (!this.clipboard) return;
    this.clipboard = {
      ...this.clipboard,
      units: this.clipboard.units.map((unit) => {
        if (!unit.liveFilter || !dependsOnRemovedValue(unit.liveFilter)) return unit;
        const employeeIds = this.clipboard?.resolvedEmployeeIdsByUnitId.get(unit.id) ?? [];
        return {
          ...unit,
          bossEmployeeId:
            unit.bossEmployeeId !== null && employeeIds.includes(unit.bossEmployeeId)
              ? unit.bossEmployeeId
              : null,
          employeeIds: [...employeeIds],
          employeePositions: unit.employeePositions.filter((position) =>
            employeeIds.includes(position.employeeId),
          ),
          liveFilter: null,
        };
      }),
    };
  }

  private handleDocumentChange(viewId: ViewId, kind: "custom" | "system"): void {
    if (this.isLoading) return;
    this.markViewDocumentChanged(viewId);
    this.onViewDocumentChange(viewId, kind);
  }

  private validateName(name: string, currentViewId?: ViewId): string {
    const normalizedName = normalizeViewName(name);
    if (!normalizedName) throw new LocalizedError(uiMessage("Enter a View name."));
    if (normalizedName.length > 100) {
      throw new LocalizedError(uiMessage("View names can contain at most 100 characters."));
    }
    const key = normalizeSearchValue(normalizedName);
    if (
      this.viewRecords.some(
        (view) =>
          view.kind === "custom" &&
          view.id !== currentViewId &&
          normalizeSearchValue(view.name) === key,
      )
    ) {
      throw new LocalizedError(uiMessage("A View with this name already exists."));
    }
    return normalizedName;
  }
}
