import type { CustomEmployeeFieldDefinition, EditableEmployeeFields } from "@org-tools/types";
import { describe, expect, test } from "vitest";

import { isUuid } from "@/lib/employee-data";
import {
  createDefaultEmployeeDisplayFormats,
  DEFAULT_EMPLOYEE_DISPLAY_FORMATS,
  DEFAULT_EMPLOYEE_DISPLAY_LINE_GAPS,
} from "@/lib/employee-display-defaults";
import { isEmployeeId } from "@/lib/employee-id";
import { createEmptyEmployeeSearchFilters } from "@/lib/employee-search";
import { createEmptyEmployeeLiveFilterRule } from "@/lib/live-unit-filter";
import { ORG_EDITOR_UNIT_NOTE_MAX_UTF8_BYTES } from "@/lib/org-editor";
import {
  createOrgEditorImageElement,
  createOrgEditorStickerElement,
  createOrgEditorTextElement,
} from "@/lib/org-editor-canvas";
import {
  createBlankOrgToolsState,
  parseOrganizationDocument,
  parseOrgToolsState,
} from "@/lib/org-file";
import type { OrgEditorUnitConfiguration } from "@/stores/org-editor-store";
import { OrgStore } from "@/stores/org-store";

const uuid = (value: number) => `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;

const employeeFields = (
  overrides: Partial<EditableEmployeeFields> = {},
): EditableEmployeeFields => ({
  avatarBase64Url: null,
  birthday: null,
  email: "alex@example.test",
  firstName: "Alex",
  gender: "unspecified",
  lastName: "Morgan",
  phone: null,
  profileUrl: null,
  tags: [{ date: null, label: "Platform" }],
  username: "alex",
  ...overrides,
});

const manualUnit = (name: string): OrgEditorUnitConfiguration => ({
  assignments: [],
  bossEmployeeId: null,
  membershipMode: "manual",
  name,
});

const populatedStore = () => {
  const store = new OrgStore();
  const unitId = store.createUnit(manualUnit("Platform"));
  const employeeId = store.createEmployee(employeeFields(), [
    { isBoss: true, position: "Lead", unitId },
  ]);
  return { employeeId, store, unitId };
};

describe("OrgToolsState", () => {
  test("loads provisioned Employees with redacted identities only in authorized projections", () => {
    const { store } = populatedStore();
    const state = store.createOrgToolsState();
    const employee = state.organization.employees[0];
    if (!employee) throw new Error("Missing employee");
    Object.assign(employee, { firstName: "", lastName: "", username: null, email: null });
    state.organization.employees.push({ ...employee, id: uuid(739) });
    expect(() => parseOrgToolsState(state)).toThrow("invalid Employee");
    expect(() => parseOrganizationDocument(state.organization)).toThrow("invalid Employee");
    expect(parseOrganizationDocument(state.organization, "projection").employees).toHaveLength(2);
    store.loadOrgToolsState(state, null, null, "projection");
    expect(store.createOrgToolsState().organization.employees).toHaveLength(2);
    state.organization.employees[1] = { ...employee };
    expect(() => parseOrgToolsState(state, "projection")).toThrow("duplicate Employee IDs");
  });

  test("accepts exactly the six supported interface locales", () => {
    for (const locale of ["ar", "en", "es", "fr", "ru", "zh"] as const) {
      expect(parseOrgToolsState(createBlankOrgToolsState("system", locale)).ui.locale).toBe(locale);
    }
    expect(() =>
      parseOrgToolsState({
        ...createBlankOrgToolsState(),
        ui: { ...createBlankOrgToolsState().ui, locale: "de" },
      }),
    ).toThrow();
  });

  test("starts with one editable organization structure", () => {
    const store = new OrgStore();
    expect(store.activeTab).toBe("orgEditor");
    expect(store.units?.roots).toEqual([]);
    const organization = store.createOrgToolsState().organization;
    expect(organization.employeeDisplayFormats).toEqual(DEFAULT_EMPLOYEE_DISPLAY_FORMATS);
    expect(organization.employeeDisplayLineGaps).toEqual(DEFAULT_EMPLOYEE_DISPLAY_LINE_GAPS);
    expect(organization.employeeFieldDefinitions).toEqual([]);
    expect(organization.employees).toEqual([]);
    expect(organization.tags).toEqual([]);
    expect(organization.views).toHaveLength(1);
    expect(organization.views[0]).toMatchObject({
      kind: "system",
      name: null,
      structure: { canvasElements: [], layoutMode: "topDown", units: [] },
    });
    expect(Object.hasOwn(organization, "analytics")).toBe(false);
    expect(Object.hasOwn(store.createOrgToolsState().ui, "analytics")).toBe(false);
    expect(store.createOrgToolsState().ui.editorImageExport).toEqual({
      excludedTagIds: [],
      hideStaffingSlots: false,
    });
  });

  test("requires exact unique Editor image export preferences", () => {
    const state = createBlankOrgToolsState();
    const firstTagId = uuid(801);
    const secondTagId = uuid(802);
    state.ui.editorImageExport = {
      excludedTagIds: [firstTagId, secondTagId],
      hideStaffingSlots: true,
    };
    expect(parseOrgToolsState(state).ui.editorImageExport).toEqual(state.ui.editorImageExport);

    const missing = structuredClone(state) as unknown as { ui: Record<string, unknown> };
    delete missing.ui.editorImageExport;
    expect(() => parseOrgToolsState(missing)).toThrow("invalid durable UI state");

    const duplicate = structuredClone(state);
    duplicate.ui.editorImageExport.excludedTagIds = [firstTagId, firstTagId];
    expect(() => parseOrgToolsState(duplicate)).toThrow("invalid durable UI state");

    const extra = structuredClone(state) as unknown as {
      ui: { editorImageExport: Record<string, unknown> };
    };
    extra.ui.editorImageExport.legacy = true;
    expect(() => parseOrgToolsState(extra)).toThrow("invalid durable UI state");
  });

  test("rejects removed Analytics state and active-tab values", () => {
    const organizationCandidate = structuredClone(createBlankOrgToolsState()) as unknown as {
      organization: Record<string, unknown>;
    };
    organizationCandidate.organization.analytics = { filters: [], tabs: [], widgets: [] };
    expect(() => parseOrgToolsState(organizationCandidate)).toThrow("invalid top-level structure");

    const uiCandidate = structuredClone(createBlankOrgToolsState()) as unknown as {
      ui: Record<string, unknown>;
    };
    uiCandidate.ui.analytics = {};
    expect(() => parseOrgToolsState(uiCandidate)).toThrow("invalid durable UI state");

    const activeTabCandidate = structuredClone(createBlankOrgToolsState()) as unknown as {
      ui: { activeTab: string };
    };
    activeTabCandidate.ui.activeTab = "analytics";
    expect(() => parseOrgToolsState(activeTabCandidate)).toThrow("invalid durable UI state");
  });

  test("requires and round-trips exact Employee display formats", () => {
    const state = createBlankOrgToolsState();
    state.organization.employeeDisplayFormats = {
      editor: "{fullName}\n{email}",
      editorExport: "{fullName}",
      employees: "{email}",
      units: "{position}",
    };
    expect(parseOrgToolsState(state).organization.employeeDisplayFormats).toEqual(
      state.organization.employeeDisplayFormats,
    );

    const missing = structuredClone(state) as unknown as {
      organization: Record<string, unknown>;
    };
    delete missing.organization.employeeDisplayFormats;
    expect(() => parseOrgToolsState(missing)).toThrow("invalid top-level structure");

    const extra = structuredClone(state) as unknown as {
      organization: { employeeDisplayFormats: Record<string, unknown> };
    };
    extra.organization.employeeDisplayFormats.legacy = "{fullName}";
    expect(() => parseOrgToolsState(extra)).toThrow("invalid top-level structure");

    const invalid = structuredClone(state) as unknown as {
      organization: { employeeDisplayFormats: Record<string, unknown> };
    };
    invalid.organization.employeeDisplayFormats.editor = null;
    expect(() => parseOrgToolsState(invalid)).toThrow("invalid top-level structure");
  });

  test("localizes default boss ternaries and requires bounded Employee line gaps", () => {
    for (const locale of ["ar", "en", "es", "fr", "ru", "zh"] as const) {
      const state = createBlankOrgToolsState("system", locale);
      expect(state.organization.employeeDisplayFormats).toEqual(
        createDefaultEmployeeDisplayFormats(locale),
      );
      expect(state.organization.employeeDisplayFormats.employees).toBe(
        "**{fullName}** {positions} {tags}",
      );
      expect(state.organization.employeeDisplayFormats.units).toBe(
        "**{fullName}** {positions} {tags}",
      );
      expect(state.organization.employeeDisplayLineGaps).toEqual(
        DEFAULT_EMPLOYEE_DISPLAY_LINE_GAPS,
      );
      expect(Object.values(state.organization.employeeDisplayLineGaps)).toEqual([5, 5, 5, 5]);
    }

    const state = createBlankOrgToolsState();
    state.organization.employeeDisplayLineGaps.editor = 24;
    expect(parseOrgToolsState(state).organization.employeeDisplayLineGaps.editor).toBe(24);
    for (const invalidGap of [-1, 1.5, 25]) {
      const invalid = structuredClone(state);
      invalid.organization.employeeDisplayLineGaps.editor = invalidGap;
      expect(() => parseOrgToolsState(invalid)).toThrow("invalid top-level structure");
    }
    const missing = structuredClone(state) as unknown as {
      organization: { employeeDisplayLineGaps: Record<string, unknown> };
    };
    delete missing.organization.employeeDisplayLineGaps.units;
    expect(() => parseOrgToolsState(missing)).toThrow("invalid top-level structure");
  });

  test("round-trips exact canvas elements and rejects missing, unsafe, or cyclic shapes", () => {
    const state = createBlankOrgToolsState();
    const structure = state.organization.views[0]?.structure;
    if (!structure) throw new Error("Expected a system View.");
    const first = {
      ...createOrgEditorStickerElement({ x: 120, y: 80 }),
      id: uuid(91),
    };
    const second = {
      ...createOrgEditorTextElement({ x: 420, y: 80 }),
      attachment: {
        offset: { x: 12, y: 0 },
        sourceAnchorId: "leftCenter" as const,
        target: {
          anchorId: "rightCenter" as const,
          owner: { elementId: first.id, type: "element" as const },
        },
      },
      id: uuid(92),
    };
    first.typography = { ...first.typography, fontFamily: "Manrope", fontWeight: 500 };
    second.typography = { ...second.typography, fontFamily: "Inter", fontWeight: 500 };
    structure.canvasElements = [first, second];
    expect(parseOrgToolsState(state).organization.views[0]?.structure.canvasElements).toEqual([
      first,
      second,
    ]);

    const fractional = structuredClone(state);
    const fractionalElement = fractional.organization.views[0]?.structure.canvasElements[0];
    if (!fractionalElement || fractionalElement.type === "arrow") {
      throw new Error("Expected a rectangular canvas element.");
    }
    fractionalElement.width = 220.5;
    fractionalElement.height = 168.25;
    expect(
      parseOrgToolsState(fractional).organization.views[0]?.structure.canvasElements[0],
    ).toMatchObject({ height: 168.25, width: 220.5 });

    const missing = structuredClone(state) as unknown as {
      organization: { views: Array<{ structure: Record<string, unknown> }> };
    };
    delete missing.organization.views[0]?.structure.canvasElements;
    expect(() => parseOrgToolsState(missing)).toThrow();

    const duplicate = structuredClone(state);
    const duplicateElements = duplicate.organization.views[0]?.structure.canvasElements;
    const duplicateFirst = duplicateElements?.[0];
    const duplicateSecond = duplicateElements?.[1];
    if (!duplicateElements || !duplicateFirst || !duplicateSecond) {
      throw new Error("Expected canvas elements.");
    }
    duplicateElements[1] = { ...duplicateSecond, id: duplicateFirst.id };
    expect(() => parseOrgToolsState(duplicate)).toThrow();

    const cyclic = structuredClone(state);
    const cyclicElements = cyclic.organization.views[0]?.structure.canvasElements;
    const cyclicFirst = cyclicElements?.[0];
    const cyclicSecond = cyclicElements?.[1];
    if (cyclicFirst?.type !== "sticker" || cyclicSecond?.type !== "text") {
      throw new Error("Expected text-backed canvas elements.");
    }
    cyclicFirst.attachment = {
      offset: { x: 0, y: 0 },
      sourceAnchorId: "center",
      target: {
        anchorId: "center",
        owner: { elementId: cyclicSecond.id, type: "element" },
      },
    };
    expect(() => parseOrgToolsState(cyclic)).toThrow();

    const unsafe = createBlankOrgToolsState();
    const unsafeStructure = unsafe.organization.views[0]?.structure;
    if (!unsafeStructure) throw new Error("Expected a system View.");
    unsafeStructure.canvasElements = [
      createOrgEditorImageElement({
        dataUrl: "https://example.test/remote.png",
        intrinsicHeight: 100,
        intrinsicWidth: 100,
        point: { x: 0, y: 0 },
      }),
    ];
    expect(() => parseOrgToolsState(unsafe)).toThrow();
  });

  test("round-trips exact Staffing Slots and rejects preceding or dangling shapes atomically", () => {
    const { store, unitId } = populatedStore();
    const tag = store.tagDefinitions[0];
    if (!tag) throw new Error("Expected a Tag.");
    const staffingSlotId = store.mainOrgEditor.addStaffingSlot(unitId, {
      name: "Platform Engineer",
      tags: [{ date: "2026-10-01", tagId: tag.id }],
    });
    if (!staffingSlotId) throw new Error("Expected a Staffing Slot.");
    const text = {
      ...createOrgEditorTextElement({ x: 640, y: 120 }),
      attachment: {
        offset: { x: 24, y: 0 },
        sourceAnchorId: "leftCenter" as const,
        target: {
          anchorId: "rightCenter" as const,
          owner: { staffingSlotId, type: "staffingSlot" as const, unitId },
        },
      },
    };
    store.mainOrgEditor.addCanvasElement(text);
    store.mainOrgEditor.setSelectedItems([{ staffingSlotId, type: "staffingSlot", unitId }]);
    const state = store.createOrgToolsState();
    expect(parseOrgToolsState(state)).toEqual(state);

    const precedingSlotShape = structuredClone(state) as unknown as {
      organization: {
        views: Array<{
          structure: { units: Array<{ staffingSlots: Array<Record<string, unknown>> }> };
        }>;
      };
    };
    const precedingSlot =
      precedingSlotShape.organization.views[0]?.structure.units[0]?.staffingSlots[0];
    if (!precedingSlot) throw new Error("Expected a persisted Staffing Slot.");
    precedingSlot.title = precedingSlot.name;
    precedingSlot.backgroundColor = "blue";
    delete precedingSlot.name;
    expect(() => parseOrgToolsState(precedingSlotShape)).toThrow("invalid View structure");

    const extraField = structuredClone(state) as unknown as {
      organization: {
        views: Array<{
          structure: { units: Array<{ staffingSlots: Array<Record<string, unknown>> }> };
        }>;
      };
    };
    const slotWithExtraField =
      extraField.organization.views[0]?.structure.units[0]?.staffingSlots[0];
    if (!slotWithExtraField) throw new Error("Expected a persisted Staffing Slot.");
    slotWithExtraField.backgroundColor = "blue";
    expect(() => parseOrgToolsState(extraField)).toThrow("invalid View structure");

    const preceding = structuredClone(state) as unknown as {
      organization: { views: Array<{ structure: { units: Array<Record<string, unknown>> } }> };
    };
    delete preceding.organization.views[0]?.structure.units[0]?.staffingSlots;
    expect(() => parseOrgToolsState(preceding)).toThrow("invalid View structure");

    const duplicate = structuredClone(state);
    const duplicateUnit = duplicate.organization.views[0]?.structure.units[0];
    const position = duplicateUnit?.staffingSlots[0];
    if (!duplicateUnit || !position) throw new Error("Expected a persisted Staffing Slot.");
    duplicateUnit.staffingSlots.push(structuredClone(position));
    expect(() => parseOrgToolsState(duplicate)).toThrow("duplicate Staffing Slot IDs");

    const blank = structuredClone(state);
    const blankSlot = blank.organization.views[0]?.structure.units[0]?.staffingSlots[0];
    if (!blankSlot) throw new Error("Expected a persisted Staffing Slot.");
    blankSlot.name = " ";
    expect(() => parseOrgToolsState(blank)).toThrow("invalid View structure");

    const unnamed = structuredClone(state);
    const unnamedSlot = unnamed.organization.views[0]?.structure.units[0]?.staffingSlots[0];
    if (!unnamedSlot) throw new Error("Expected a persisted Staffing Slot.");
    unnamedSlot.name = null;
    expect(parseOrgToolsState(unnamed)).toEqual(unnamed);

    const missingTag = structuredClone(state);
    const missingTagPosition =
      missingTag.organization.views[0]?.structure.units[0]?.staffingSlots[0];
    if (!missingTagPosition) throw new Error("Expected a persisted position.");
    missingTagPosition.tags[0] = { date: null, tagId: uuid(999) };
    expect(() => parseOrgToolsState(missingTag)).toThrow("references a missing Tag");

    const live = structuredClone(state);
    const liveView = live.organization.views[0];
    const liveUnit = liveView?.structure.units[0];
    const liveViewUi = live.ui.editor.views[0];
    if (!liveView || !liveUnit || !liveViewUi) throw new Error("Expected a View and Unit.");
    liveView.structure.canvasElements = [];
    liveViewUi.selectedItems = [];
    liveUnit.bossEmployeeId = null;
    liveUnit.employeeIds = [];
    liveUnit.employeePositions = [];
    liveUnit.liveFilter = {
      ...createEmptyEmployeeLiveFilterRule(),
      selectedTags: [tag.id],
    };
    expect(parseOrgToolsState(live)).toEqual(live);
    expect(parseOrganizationDocument(live.organization)).toEqual(live.organization);
    liveUnit.liveFilter.selectedTags = [uuid(997)];
    expect(() => parseOrganizationDocument(live.organization)).toThrow("missing Tag");
    expect(() => parseOrgToolsState(live)).toThrow("missing Tag");

    const danglingSelection = structuredClone(state);
    const viewUi = danglingSelection.ui.editor.views[0];
    if (!viewUi) throw new Error("Expected View UI.");
    viewUi.selectedItems = [{ staffingSlotId: uuid(998), type: "staffingSlot", unitId }];
    expect(parseOrganizationDocument(danglingSelection.organization)).toEqual(state.organization);
    expect(() => parseOrgToolsState(danglingSelection)).toThrow("selects a missing Staffing Slot");

    const danglingAnchor = structuredClone(state);
    const anchoredText = danglingAnchor.organization.views[0]?.structure.canvasElements.find(
      (element) => element.id === text.id,
    );
    if (anchoredText?.type !== "text" || !anchoredText.attachment) {
      throw new Error("Expected an attached Text element.");
    }
    anchoredText.attachment.target.owner = {
      staffingSlotId: uuid(997),
      type: "staffingSlot",
      unitId,
    };
    expect(() => parseOrgToolsState(danglingAnchor)).toThrow("references a missing Staffing Slot");
  });

  test("normalizes preceding Text and Sticker shapes and rejects invalid rich ranges atomically", () => {
    const state = createBlankOrgToolsState();
    const structure = state.organization.views[0]?.structure;
    if (!structure) throw new Error("Expected a system View.");
    const current = {
      ...createOrgEditorTextElement({ x: 120, y: 80 }),
      id: uuid(93),
      text: "A👩🏽‍💻B",
      width: 220.5,
    };
    const preceding = structuredClone(current) as unknown as Record<string, unknown>;
    delete preceding.autoWidth;
    delete preceding.fillColor;
    delete preceding.fillMode;
    delete preceding.formatRuns;
    structure.canvasElements = [preceding as never];
    const normalized = parseOrgToolsState(state);
    expect(normalized.organization.views[0]?.structure.canvasElements[0]).toMatchObject({
      autoWidth: false,
      fillColor: "amber",
      fillMode: "none",
      formatRuns: [],
      typography: { verticalAlign: "top" },
      width: 220.5,
    });
    const restored = new OrgStore();
    restored.loadOrgToolsState(normalized, "preceding-state.json", null);
    expect(restored.orgEditor.canUndo).toBe(false);

    const stickerState = createBlankOrgToolsState();
    const stickerStructure = stickerState.organization.views[0]?.structure;
    if (!stickerStructure) throw new Error("Expected a system View.");
    const sticker = {
      ...createOrgEditorStickerElement({ x: 120, y: 80 }),
      id: uuid(94),
      text: "A👩🏽‍💻B",
    };
    const precedingSticker = structuredClone(sticker) as unknown as Record<string, unknown>;
    delete precedingSticker.formatRuns;
    stickerStructure.canvasElements = [precedingSticker as never];
    expect(
      parseOrgToolsState(stickerState).organization.views[0]?.structure.canvasElements[0],
    ).toMatchObject({ formatRuns: [], type: "sticker" });

    for (const formatRuns of [
      [
        {
          end: 2,
          start: 1,
          typography: { color: "blue", fontFamily: "Georgia", fontSize: 18, fontWeight: 700 },
        },
      ],
      [
        {
          end: current.text.length - 1,
          start: 1,
          typography: { color: "blue", fontFamily: "Georgia", fontSize: 18, fontWeight: 700 },
        },
        {
          end: current.text.length,
          start: 2,
          typography: { color: "rose", fontFamily: "Lobster", fontSize: 20, fontWeight: 400 },
        },
      ],
    ]) {
      const invalidState = createBlankOrgToolsState();
      const invalidStructure = invalidState.organization.views[0]?.structure;
      if (!invalidStructure) throw new Error("Expected a system View.");
      invalidStructure.canvasElements = [{ ...current, formatRuns } as never];
      expect(() => parseOrgToolsState(invalidState)).toThrow();

      const invalidStickerState = createBlankOrgToolsState();
      const invalidStickerStructure = invalidStickerState.organization.views[0]?.structure;
      if (!invalidStickerStructure) throw new Error("Expected a system View.");
      invalidStickerStructure.canvasElements = [{ ...sticker, formatRuns } as never];
      expect(() => parseOrgToolsState(invalidStickerState)).toThrow();
    }
  });

  test("round-trips Employees, assignments, structure, and Editor UI", () => {
    const { employeeId, store, unitId } = populatedStore();
    store.updateEmployee(
      employeeId,
      employeeFields({ email: "alex.morgan@example.test", gender: "female" }),
      [{ isBoss: true, position: "Engineering Lead", unitId }],
    );
    const nextEmployeeId = store.organizationEmployees[0]?.id;
    if (!nextEmployeeId) throw new Error("Expected an Employee.");
    store.orgEditor.setViewport({ scale: 1.25, x: 40, y: 60 });
    store.orgEditor.setSelectedItems([{ type: "unit", unitId }]);
    store.orgEditor.toggleUnitDistributionMode(unitId);
    store.orgEditor.setUnitNoteMarkdown(unitId, "# Platform\n\nOwns delivery.");
    store.setTheme("dark");

    const state = store.createOrgToolsState();
    const restored = new OrgStore();
    restored.loadOrgToolsState(
      parseOrgToolsState(JSON.parse(JSON.stringify(state))),
      "state.json",
      null,
    );

    expect(isEmployeeId(nextEmployeeId)).toBe(true);
    expect(restored.theme).toBe("dark");
    expect(restored.orgEditor.viewport).toEqual({ scale: 1.25, x: 40, y: 60 });
    expect(restored.orgEditor.distributionModeUnitIds).toEqual([unitId]);
    expect(restored.orgEditor.units[0]?.noteMarkdown).toBe("# Platform\n\nOwns delivery.");
    expect(
      restored.uiOrgStructure?.indexes.employeesById.get(nextEmployeeId)?.unitPositions[0],
    ).toMatchObject({
      isBoss: true,
      position: "Engineering Lead",
      unitId,
    });
    expect(restored.createOrgToolsState()).toEqual(state);
  });

  test("requires a canonical bounded note on every Unit", () => {
    const { store } = populatedStore();
    const missing = structuredClone(store.createOrgToolsState());
    const missingUnit = missing.organization.views[0]?.structure.units[0] as unknown as Record<
      string,
      unknown
    >;
    delete missingUnit.noteMarkdown;
    expect(() => parseOrgToolsState(missing)).toThrow();

    const oversized = structuredClone(store.createOrgToolsState());
    const oversizedUnit = oversized.organization.views[0]?.structure.units[0];
    if (!oversizedUnit) throw new Error("Expected a Unit.");
    oversizedUnit.noteMarkdown = "x".repeat(ORG_EDITOR_UNIT_NOTE_MAX_UTF8_BYTES + 1);
    expect(() => parseOrgToolsState(oversized)).toThrow();

    const nonCanonical = structuredClone(store.createOrgToolsState());
    const nonCanonicalUnit = nonCanonical.organization.views[0]?.structure.units[0];
    if (!nonCanonicalUnit) throw new Error("Expected a Unit.");
    nonCanonicalUnit.noteMarkdown = "line one\r\nline two";
    expect(() => parseOrgToolsState(nonCanonical)).toThrow();
  });

  test("clones isolated Views while keeping Employees global", () => {
    const { employeeId, store, unitId } = populatedStore();
    const systemViewId = store.systemOrgViewId;
    store.mainOrgEditor.setViewport({ scale: 1.2, x: 48, y: -24 });
    store.mainOrgEditor.setSelectedItems([{ type: "unit", unitId }]);
    store.mainOrgEditor.toggleUnitDistributionMode(unitId);

    const customViewId = store.createOrgView("Scenario A", {
      type: "copy",
      viewId: systemViewId,
    });
    const copiedUnit = store.orgEditor.units[0];
    expect(copiedUnit?.id).not.toBe(unitId);
    expect(store.orgEditor.viewport).toEqual({ scale: 1.2, x: 48, y: -24 });
    expect(store.orgEditor.selectedItems).toEqual([]);
    expect(store.orgEditor.distributionModeUnitIds).toEqual(copiedUnit ? [copiedUnit.id] : []);

    store.orgEditor.addUnit({ name: "Scenario only", x: 480, y: 0 });
    expect(store.mainOrgEditor.units).toHaveLength(1);
    expect(store.orgEditor.units).toHaveLength(2);

    store.updateEmployee(
      employeeId,
      employeeFields({ firstName: "Avery" }),
      copiedUnit ? [{ isBoss: true, position: "Lead", unitId: copiedUnit.id }] : [],
      customViewId,
    );
    expect(store.uiOrgStructure?.indexes.employeesById.get(employeeId)?.firstName).toBe("Avery");
    expect(store.editorUnits?.indexes.employeesById.get(employeeId)?.firstName).toBe("Avery");

    store.renameOrgView(customViewId, "Scenario B");
    expect(store.activeOrgView?.name).toBe("Scenario B");
    store.deleteOrgView(customViewId);
    expect(store.activeOrgViewId).toBe(systemViewId);
    expect(store.orgViewList).toHaveLength(1);
  });

  test("keeps an Employee global while clearing assignments only in the selected View", () => {
    const { employeeId, store, unitId } = populatedStore();
    const systemViewId = store.systemOrgViewId;
    const customViewId = store.createOrgView("Unassigned scenario", {
      type: "copy",
      viewId: systemViewId,
    });
    const copiedUnit = store.orgEditor.units[0];
    if (!copiedUnit) throw new Error("Expected a copied Unit.");
    store.orgEditor.clearHistory();

    store.updateEmployee(employeeId, employeeFields(), [], customViewId);

    expect(store.organizationEmployees.some((employee) => employee.id === employeeId)).toBe(true);
    expect(store.mainOrgEditor.units.find((unit) => unit.id === unitId)?.employeeIds).toContain(
      employeeId,
    );
    expect(store.orgEditor.units[0]?.employeeIds).not.toContain(employeeId);
    expect(store.orgEditor.canUndo).toBe(true);

    store.orgEditor.undo();
    expect(store.orgEditor.units[0]?.employeeIds).toContain(employeeId);
    store.orgEditor.redo();
    expect(store.orgEditor.units[0]?.employeeIds).not.toContain(employeeId);

    const persisted = parseOrgToolsState(store.createOrgToolsState());
    expect(persisted.organization.employees.some((employee) => employee.id === employeeId)).toBe(
      true,
    );
    expect(
      persisted.organization.views
        .find((view) => view.id === systemViewId)
        ?.structure.units[0]?.employeeIds.includes(employeeId),
    ).toBe(true);
    expect(
      persisted.organization.views
        .find((view) => view.id === customViewId)
        ?.structure.units[0]?.employeeIds.includes(employeeId),
    ).toBe(false);
  });

  test("keeps View UI isolated and restores the active View", () => {
    const { store, unitId } = populatedStore();
    store.mainOrgEditor.setViewport({ scale: 1.1, x: 24, y: 48 });
    store.mainOrgEditor.setSelectedItems([{ type: "unit", unitId }]);
    const customViewId = store.createOrgView("Scenario", { type: "blank" });
    const customUnitId = store.orgEditor.addUnit({ name: "Future", x: 240, y: 120 });
    store.orgEditor.setViewport({ scale: 0.8, x: -96, y: 72 });
    store.orgEditor.setSelectedItems([{ type: "unit", unitId: customUnitId }]);
    store.orgEditor.toggleUnitDistributionMode(customUnitId);

    const restored = new OrgStore();
    restored.loadOrgToolsState(store.createOrgToolsState(), null, null);

    expect(restored.activeOrgViewId).toBe(customViewId);
    expect(restored.orgEditor.viewport).toEqual({ scale: 0.8, x: -96, y: 72 });
    expect(restored.orgEditor.selectedItems).toEqual([{ type: "unit", unitId: customUnitId }]);
    expect(restored.orgEditor.distributionModeUnitIds).toEqual([customUnitId]);
    expect(restored.mainOrgEditor.viewport).toEqual({ scale: 1.1, x: 24, y: 48 });
    expect(restored.mainOrgEditor.selectedItems).toEqual([{ type: "unit", unitId }]);
    expect(restored.mainOrgEditor.distributionModeUnitIds).toEqual([]);
  });

  test("requires valid unique distribution Unit IDs in every View UI entry", () => {
    const { store, unitId } = populatedStore();
    const state = store.createOrgToolsState();
    const viewUi = state.ui.editor.views[0];
    if (!viewUi) throw new Error("Expected View UI.");

    const missing = structuredClone(state) as unknown as {
      ui: { editor: { views: Array<Record<string, unknown>> } };
    };
    delete missing.ui.editor.views[0]?.distributionModeUnitIds;
    expect(() => parseOrgToolsState(missing)).toThrow();

    const duplicate = structuredClone(state);
    const duplicateViewUi = duplicate.ui.editor.views[0];
    if (!duplicateViewUi) throw new Error("Expected duplicate View UI.");
    duplicateViewUi.distributionModeUnitIds = [unitId, unitId];
    expect(() => parseOrgToolsState(duplicate)).toThrow("must be unique");

    const foreign = structuredClone(state);
    const foreignViewUi = foreign.ui.editor.views[0];
    if (!foreignViewUi) throw new Error("Expected foreign View UI.");
    foreignViewUi.distributionModeUnitIds = [uuid(999)];
    expect(() => parseOrgToolsState(foreign)).toThrow("outside its View");
  });

  test("normalizes unique custom View names and protects the system View", () => {
    const store = new OrgStore();
    const customViewId = store.createOrgView("  Future   organization  ", { type: "blank" });
    expect(store.activeOrgView?.name).toBe("Future organization");
    expect(() => store.createOrgView("ＦＵＴＵＲＥ ORGANIZATION", { type: "blank" })).toThrow(
      "already exists",
    );
    expect(() => store.renameOrgView(customViewId, " ")).toThrow("Enter a View name");
    store.renameOrgView(store.systemOrgViewId, "Renamed system");
    store.deleteOrgView(store.systemOrgViewId);
    expect(store.orgViewList.find((view) => view.kind === "system")).toBeDefined();
  });

  test("clears source-specific Download state when switching Views", () => {
    const { employeeId, store, unitId } = populatedStore();
    const customViewId = store.createOrgView("Alternative", { type: "blank" });
    store.addExportSelection({ employeeId, id: `employee:${employeeId}`, type: "employee" });
    store.setExportExcludedJsonUnitIds([unitId]);
    store.setDownloadUi({ employeeQuery: "Alex", selectedQuery: "Morgan", unitQuery: "Platform" });

    store.selectDownloadOrgView(customViewId);

    expect(store.exportSelections).toEqual([]);
    expect(store.exportExcludedJsonUnitIds).toEqual([]);
    expect(store.downloadUi).toMatchObject({
      employeeQuery: "",
      selectedQuery: "",
      unitQuery: "",
    });
  });

  test("rejects old structures and invalid View graphs", () => {
    const oldState = createBlankOrgToolsState() as unknown as Record<string, unknown>;
    const organization = structuredClone(oldState.organization) as Record<string, unknown>;
    delete organization.views;
    organization.structure = { layoutMode: "topDown", units: [] };
    expect(() => parseOrgToolsState({ ...oldState, organization })).toThrow();

    const duplicateSystem = createBlankOrgToolsState();
    const sourceSystem = duplicateSystem.organization.views[0];
    if (!sourceSystem) throw new Error("Expected the system View.");
    duplicateSystem.organization.views.push({
      ...structuredClone(sourceSystem),
      id: uuid(998),
    });
    expect(() => parseOrgToolsState(duplicateSystem)).toThrow("exactly one system View");

    const { store } = populatedStore();
    const customViewId = store.createOrgView("Duplicate Unit", {
      type: "copy",
      viewId: store.systemOrgViewId,
    });
    const duplicateUnitState = store.createOrgToolsState();
    const systemUnitId = duplicateUnitState.organization.views.find(
      (view) => view.kind === "system",
    )?.structure.units[0]?.id;
    const customView = duplicateUnitState.organization.views.find(
      (view) => view.id === customViewId,
    );
    if (!systemUnitId || !customView?.structure.units[0]) {
      throw new Error("Expected Units in both Views.");
    }
    customView.structure.units[0].id = systemUnitId;
    expect(() => parseOrgToolsState(duplicateUnitState)).toThrow("duplicate Unit IDs across Views");
  });

  test("keeps the stable Employee UUID after an identity edit", () => {
    const { employeeId, store, unitId } = populatedStore();
    store.addExportSelection({ employeeId, id: `employee:${employeeId}`, type: "employee" });
    store.orgEditor.setSelectedItems([{ employeeId, type: "employee", unitId }]);
    store.updateEmployee(employeeId, employeeFields({ email: "new@example.test" }), [
      { isBoss: true, position: "Lead", unitId },
    ]);
    const nextId = store.organizationEmployees[0]?.id;
    expect(nextId).toBe(employeeId);
    expect(store.orgEditor.units[0]?.employeeIds).toEqual([nextId]);
    expect(store.orgEditor.units[0]?.bossEmployeeId).toBe(nextId);
    expect(store.orgEditor.selectedItems).toEqual([
      { employeeId: nextId, type: "employee", unitId },
    ]);
    expect(store.exportSelections[0]).toMatchObject({ employeeId: nextId });
  });

  test("rejects duplicate normalized identities atomically", () => {
    const { store, unitId } = populatedStore();
    const before = store.createOrgToolsState();
    expect(() =>
      store.createEmployee(
        employeeFields({ email: " ALEX@EXAMPLE.TEST ", firstName: "ＡLEX", lastName: "Morgan" }),
        [{ isBoss: false, position: null, unitId }],
      ),
    ).toThrow("already exists");
    expect(store.createOrgToolsState()).toEqual(before);
  });

  test("rejects old View state and non-UUID Employee IDs", () => {
    const state = populatedStore().store.createOrgToolsState();
    const oldShape = structuredClone(state) as unknown as Record<string, unknown>;
    oldShape.organization = { employees: state.organization.employees, views: [] };
    expect(() => parseOrgToolsState(oldShape)).toThrow("top-level structure");

    const mismatched = structuredClone(state);
    const employee = mismatched.organization.employees[0];
    if (!employee) throw new Error("Expected an Employee.");
    employee.id = "0".repeat(64);
    expect(() => parseOrgToolsState(mismatched)).toThrow("invalid Employee");
  });

  test("accepts complete birthdays and rejects obsolete birthday state", () => {
    const state = populatedStore().store.createOrgToolsState();
    const employee = state.organization.employees[0];
    if (!employee) throw new Error("Expected an Employee.");
    employee.birthday = "29.02.1900";
    expect(parseOrgToolsState(state).organization.employees[0]?.birthday).toBe("29.02.1900");

    const obsolete = structuredClone(state);
    const obsoleteEmployee = obsolete.organization.employees[0];
    if (!obsoleteEmployee) throw new Error("Expected an Employee.");
    obsoleteEmployee.birthday = "02-29";
    expect(() => parseOrgToolsState(obsolete)).toThrow("invalid Employee");
  });

  test("accepts canonical custom Tag colors and rejects other HEX forms atomically", () => {
    const { store } = populatedStore();
    const state = store.createOrgToolsState();
    const tag = state.organization.tags[0];
    if (!tag) throw new Error("Expected a Tag definition.");
    tag.color = "#7c3aed";
    expect(parseOrgToolsState(state).organization.tags[0]?.color).toBe("#7c3aed");

    tag.color = "#7c3aed80";
    expect(parseOrgToolsState(state).organization.tags[0]?.color).toBe("#7c3aed80");

    for (const color of ["#7C3AED", "#73e", "#7C3AED80", "#7c3aed8", "7c3aed"] as const) {
      const invalid = structuredClone(state);
      const invalidTag = invalid.organization.tags[0];
      if (!invalidTag) throw new Error("Expected a Tag definition.");
      invalidTag.color = color as `#${string}`;
      expect(() => parseOrgToolsState(invalid)).toThrow("invalid Tags");
    }
  });

  test("rejects obsolete row-mode, CSV, and flat Unit Download state", () => {
    const state = createBlankOrgToolsState();
    const rowMode = structuredClone(state) as unknown as {
      ui: { download: Record<string, unknown> };
    };
    rowMode.ui.download.rowMode = "allUnits";
    expect(() => parseOrgToolsState(rowMode)).toThrow("invalid durable UI state");

    const obsolete = structuredClone(state) as unknown as {
      ui: { download: Record<string, unknown> };
    };
    obsolete.ui.download = {
      ...obsolete.ui.download,
      flatUnitFieldOrder: ["unitName"],
      tabMode: "csv",
      unitFullPathSeparator: " / ",
    };
    expect(() => parseOrgToolsState(obsolete)).toThrow("invalid durable UI state");
  });

  test("requires one complete unified JSON top-level field order", () => {
    const state = createBlankOrgToolsState();
    state.ui.download.jsonTopLevelFieldOrder = [
      "tags",
      "username",
      "units",
      ...state.ui.download.jsonTopLevelFieldOrder.filter(
        (field) => field !== "tags" && field !== "username" && field !== "units",
      ),
    ];
    expect(parseOrgToolsState(state).ui.download.jsonTopLevelFieldOrder.slice(0, 3)).toEqual([
      "tags",
      "username",
      "units",
    ]);

    const missing = structuredClone(state);
    missing.ui.download.jsonTopLevelFieldOrder.pop();
    expect(() => parseOrgToolsState(missing)).toThrow("invalid durable UI state");

    const obsolete = structuredClone(state) as unknown as {
      ui: { download: Record<string, unknown> };
    };
    obsolete.ui.download.employeeFieldOrder = obsolete.ui.download.jsonTopLevelFieldOrder;
    delete obsolete.ui.download.jsonTopLevelFieldOrder;
    expect(() => parseOrgToolsState(obsolete)).toThrow("invalid durable UI state");
  });

  test("uses UUIDs for Employees and Units", () => {
    const { employeeId, unitId } = populatedStore();
    expect(isEmployeeId(employeeId)).toBe(true);
    expect(isUuid(unitId)).toBe(true);
  });

  test("enforces required custom values on the next Employee save", () => {
    const { employeeId, store, unitId } = populatedStore();
    const definition: CustomEmployeeFieldDefinition = {
      allowCustomOptions: false,
      id: uuid(301),
      key: "department",
      kind: "value",
      multiple: false,
      name: "Department",
      options: [],
      required: true,
      valueType: "text",
    };
    store.saveEmployeeFieldDefinition(definition);

    expect(() =>
      store.updateEmployee(employeeId, employeeFields(), [
        { isBoss: true, position: "Lead", unitId },
      ]),
    ).toThrow("required custom field");

    store.updateEmployee(
      employeeId,
      employeeFields({ customFieldValues: { [definition.id]: "Engineering" } }),
      [{ isBoss: true, position: "Lead", unitId }],
    );
    expect(store.organizationEmployees[0]?.customFieldValues[definition.id]).toBe("Engineering");
  });

  test("deletes unreferenced custom fields without removed Analytics guards", () => {
    const store = new OrgStore();
    const definition: CustomEmployeeFieldDefinition = {
      allowCustomOptions: false,
      id: uuid(399),
      key: "temporary",
      kind: "value",
      multiple: false,
      name: "Temporary",
      options: [],
      required: false,
      valueType: "text",
    };
    store.saveEmployeeFieldDefinition(definition);

    store.deleteEmployeeFieldDefinition(definition.id);

    expect(store.employeeFieldDefinitions).toEqual([]);
  });

  test("clears incompatible values and filters when a Value field type changes", () => {
    const { employeeId, store, unitId } = populatedStore();
    const definition: CustomEmployeeFieldDefinition = {
      allowCustomOptions: false,
      id: uuid(302),
      key: "department",
      kind: "value",
      multiple: false,
      name: "Department",
      options: [],
      required: false,
      valueType: "text",
    };
    store.saveEmployeeFieldDefinition(definition);
    store.updateEmployee(
      employeeId,
      employeeFields({ customFieldValues: { [definition.id]: "Engineering" } }),
      [{ isBoss: true, position: "Lead", unitId }],
    );
    store.setEmployeesUi("", {
      ...createEmptyEmployeeSearchFilters(),
      customFields: [
        { fieldId: definition.id, includeUnset: false, selectedValues: ["Engineering"] },
      ],
    });
    const liveUnitId = store.createUnit({
      bossEmployeeId: null,
      liveFilter: {
        ...createEmptyEmployeeLiveFilterRule(),
        customFields: [
          { fieldId: definition.id, includeUnset: false, selectedValues: ["Engineering"] },
        ],
      },
      membershipMode: "live",
      name: "Department view",
      positionOverrides: [],
    });

    store.saveEmployeeFieldDefinition({ ...definition, valueType: "number" });

    expect(store.organizationEmployees[0]?.customFieldValues[definition.id]).toBeUndefined();
    expect(store.employeesUi.filters.customFields).toEqual([]);
    expect(store.orgEditor.units.find((unit) => unit.id === liveUnitId)?.liveFilter).toBeNull();
    expect(() => store.createOrgToolsState()).not.toThrow();
  });

  test("commits custom multi-options with the Employee and prunes removed options", () => {
    const { employeeId, store, unitId } = populatedStore();
    const definition: CustomEmployeeFieldDefinition = {
      allowCustomOptions: true,
      id: uuid(303),
      key: "skills",
      kind: "value",
      multiple: true,
      name: "Skills",
      options: [{ id: uuid(304), label: "Planning" }],
      required: false,
      valueType: "option",
    };
    store.saveEmployeeFieldDefinition(definition);
    const customOption = { id: uuid(305), label: "Facilitation" };
    store.updateEmployee(
      employeeId,
      employeeFields({
        customFieldValues: {
          [definition.id]: [definition.options[0]?.id, customOption.id].filter(
            (value): value is string => Boolean(value),
          ),
        },
      }),
      [{ isBoss: true, position: "Lead", unitId }],
      store.systemOrgViewId,
      [{ fieldId: definition.id, option: customOption }],
    );
    expect(
      store.employeeFieldDefinitions.find((field) => field.id === definition.id),
    ).toMatchObject({ options: [definition.options[0], customOption] });
    expect(store.organizationEmployees[0]?.customFieldValues[definition.id]).toEqual([
      uuid(304),
      uuid(305),
    ]);

    store.saveEmployeeFieldDefinition({
      ...definition,
      options: [{ id: uuid(304), label: "Planning" }],
    });
    expect(store.organizationEmployees[0]?.customFieldValues[definition.id]).toEqual([uuid(304)]);
  });

  test("rejects obsolete Option definitions without explicit mode flags", () => {
    const store = new OrgStore();
    store.saveEmployeeFieldDefinition({
      allowCustomOptions: false,
      id: uuid(310),
      key: "level",
      kind: "value",
      multiple: false,
      name: "Level",
      options: [{ id: uuid(311), label: "Senior" }],
      required: false,
      valueType: "option",
    });
    const obsolete = structuredClone(store.createOrgToolsState()) as unknown as {
      organization: { employeeFieldDefinitions: Array<Record<string, unknown>> };
    };
    delete obsolete.organization.employeeFieldDefinitions[0]?.multiple;
    expect(() => parseOrgToolsState(obsolete)).toThrow("invalid custom Employee fields");
  });

  test("rejects duplicate Composite primary values without committing custom options", () => {
    const { employeeId, store, unitId } = populatedStore();
    const optionDefinition: CustomEmployeeFieldDefinition = {
      allowCustomOptions: true,
      id: uuid(306),
      key: "skills",
      kind: "value",
      multiple: true,
      name: "Skills",
      options: [],
      required: false,
      valueType: "option",
    };
    const primaryFieldId = uuid(308);
    const compositeDefinition: CustomEmployeeFieldDefinition = {
      fields: [
        {
          id: primaryFieldId,
          name: "Certificate",
          options: [],
          required: true,
          valueType: "text",
        },
      ],
      id: uuid(307),
      key: "certificates",
      kind: "composite",
      name: "Certificates",
      primaryFieldId,
      required: false,
    };
    store.saveEmployeeFieldDefinition(optionDefinition);
    store.saveEmployeeFieldDefinition(compositeDefinition);
    const option = { id: uuid(309), label: "New option" };
    expect(() =>
      store.updateEmployee(
        employeeId,
        employeeFields({
          customFieldValues: {
            [optionDefinition.id]: [option.id],
            [compositeDefinition.id]: [
              { [primaryFieldId]: "First Aid" },
              { [primaryFieldId]: " first  aid " },
            ],
          },
        }),
        [{ isBoss: true, position: "Lead", unitId }],
        store.systemOrgViewId,
        [{ fieldId: optionDefinition.id, option }],
      ),
    ).toThrow("primary values");
    expect(
      store.employeeFieldDefinitions.find((field) => field.id === optionDefinition.id),
    ).toMatchObject({ options: [] });
  });

  test("cascades Tag deletion through assignments and saved filters", () => {
    const { store, unitId } = populatedStore();
    const tag = store.tagDefinitions[0];
    if (!tag) throw new Error("Expected a Tag definition.");
    const staffingSlotId = store.mainOrgEditor.addStaffingSlot(unitId, {
      name: "Platform Engineer",
      tags: [{ date: "2026-10-01", tagId: tag.id }],
    });
    if (!staffingSlotId) throw new Error("Expected a Staffing Slot.");
    store.mainOrgEditor.setSelectedItems([{ type: "unit", unitId }]);
    store.mainOrgEditor.copySelected();
    store.setEmployeesUi("", {
      ...createEmptyEmployeeSearchFilters(),
      selectedTags: [tag.id],
    });
    const liveUnitId = store.createUnit({
      bossEmployeeId: null,
      liveFilter: { ...createEmptyEmployeeLiveFilterRule(), selectedTags: [tag.id] },
      membershipMode: "live",
      name: "Tagged Employees",
      positionOverrides: [],
    });
    const customViewId = store.createOrgView("Tagged scenario", {
      type: "copy",
      viewId: store.systemOrgViewId,
    });
    const customLiveUnitId = store.orgEditor.units.find(
      (unit) => unit.name === "Tagged Employees",
    )?.id;

    store.deleteTagDefinition(tag.id);

    expect(store.tagDefinitions).toEqual([]);
    expect(store.organizationEmployees[0]?.tags).toEqual([]);
    expect(store.employeesUi.filters.selectedTags).toEqual([]);
    expect(store.mainOrgEditor.units.find((unit) => unit.id === liveUnitId)?.liveFilter).toBeNull();
    expect(
      store.mainOrgEditor.units.find((unit) => unit.id === unitId)?.staffingSlots[0]?.tags,
    ).toEqual([]);
    expect(store.orgViews.clipboard?.units[0]?.staffingSlots[0]?.tags).toEqual([]);
    expect(
      store.orgViews.editorByViewId
        .get(customViewId)
        ?.units.flatMap((unit) => unit.staffingSlots)[0]?.tags,
    ).toEqual([]);
    expect(
      store.orgViews.editorByViewId
        .get(customViewId)
        ?.units.find((unit) => unit.id === customLiveUnitId)?.liveFilter,
    ).toBeNull();
    expect(() => store.createOrgToolsState()).not.toThrow();
  });

  test("rejects missing references and cyclic Live Unit dependencies", () => {
    const { store } = populatedStore();
    const invalid = structuredClone(store.createOrgToolsState());
    const unit = invalid.organization.views.find((view) => view.kind === "system")?.structure
      .units[0];
    if (!unit) throw new Error("Expected a Unit.");
    unit.parentId = uuid(999);
    expect(() => parseOrgToolsState(invalid)).toThrow("missing parent Unit");

    const state = createBlankOrgToolsState();
    const now = "2026-09-02T00:00:00.000Z";
    const firstId = uuid(101);
    const secondId = uuid(102);
    const rule = (selectedUnitIds: string[]) => ({
      ...createEmptyEmployeeLiveFilterRule(),
      selectedUnitIds,
    });
    const systemView = state.organization.views.find((view) => view.kind === "system");
    if (!systemView) throw new Error("Expected the system View.");
    systemView.structure.units = [
      {
        bossEmployeeId: null,
        collapsed: false,

        createdAt: now,
        employeeIds: [],
        employeePositions: [],
        id: firstId,
        liveFilter: rule([secondId]),
        name: "First",
        noteMarkdown: "",
        staffingSlots: [],
        order: 0,
        parentId: null,
        updatedAt: now,
        x: 0,
        y: 0,
      },
      {
        bossEmployeeId: null,
        collapsed: false,

        createdAt: now,
        employeeIds: [],
        employeePositions: [],
        id: secondId,
        liveFilter: rule([firstId]),
        name: "Second",
        noteMarkdown: "",
        staffingSlots: [],
        order: 1,
        parentId: null,
        updatedAt: now,
        x: 360,
        y: 0,
      },
    ];
    expect(() => parseOrgToolsState(state)).toThrow("cyclic dependency");
  });
});
