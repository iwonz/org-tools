import { isObservable, reaction } from "mobx";
import { describe, expect, test, vi } from "vitest";
import { createEmptyEmployeeLiveFilterRule } from "@/lib/live-unit-filter";
import {
  createDefaultOrgEditorState,
  createOrgEditorUnitFromScratch,
  getOrgEditorUnitBounds,
  ORG_EDITOR_GRID_SIZE,
  ORG_EDITOR_UNIT_NOTE_MAX_UTF8_BYTES,
} from "@/lib/org-editor";
import {
  createOrgEditorArrowElement,
  createOrgEditorImageElement,
  createOrgEditorStickerElement,
  createOrgEditorTextElement,
  getOrgEditorCanvasElementAnchorPoint,
  getOrgEditorRectAnchorPoint,
} from "@/lib/org-editor-canvas";
import { OrgEditorStore } from "@/stores/org-editor-store";

const expectUnitsOnGrid = (store: OrgEditorStore) => {
  for (const unit of store.units) {
    expect(Math.abs(unit.x % ORG_EDITOR_GRID_SIZE)).toBe(0);
    expect(Math.abs(unit.y % ORG_EDITOR_GRID_SIZE)).toBe(0);
  }
};

test("observes viewport replacements without wrapping the supplied value", () => {
  const store = new OrgEditorStore();
  const changed = vi.fn();
  const dispose = reaction(() => store.viewport, changed);
  const viewport = { ...store.viewport };

  try {
    store.setViewport(viewport);
    store.setViewport(viewport);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(store.viewport).toBe(viewport);
    expect(isObservable(store.viewport)).toBe(false);
  } finally {
    dispose();
  }
});

describe("OrgEditorStore grid geometry", () => {
  test("preserves legacy coordinates on load until an explicit move affects a Unit", () => {
    const store = new OrgEditorStore();
    const state = createDefaultOrgEditorState();
    const legacyUnit = createOrgEditorUnitFromScratch({ name: "Legacy", x: 13, y: 37 });
    const stationaryUnit = createOrgEditorUnitFromScratch({ name: "Stationary", x: 997, y: 1003 });

    store.loadState({ ...state, units: [legacyUnit, stationaryUnit] });
    expect(store.units.map(({ x, y }) => ({ x, y }))).toEqual([
      { x: 13, y: 37 },
      { x: 997, y: 1003 },
    ]);

    store.moveUnitsFromPositions([{ unitId: legacyUnit.id, x: 13, y: 37 }], { x: 19, y: 20 });
    expect(store.units.find((unit) => unit.id === legacyUnit.id)).toMatchObject({ x: 24, y: 48 });
    expect(store.units.find((unit) => unit.id === stationaryUnit.id)).toMatchObject({
      x: 997,
      y: 1003,
    });
  });

  test("snaps add, overlap avoidance, relayout, arrangement, and paste operations", () => {
    const store = new OrgEditorStore();
    const rootId = store.addUnit({ name: "Root", x: 13, y: 37 });
    store.addUnit({ name: "Overlapping root", x: 13, y: 37 });
    store.addUnit({ name: "Child", parentId: rootId, x: 317, y: 211 });
    store.addUnits([createOrgEditorUnitFromScratch({ name: "Imported", x: 503, y: 619 })]);
    expectUnitsOnGrid(store);

    store.applyLayout("leftRight");
    expectUnitsOnGrid(store);

    store.setUnitsCollapsed([rootId], true, { includeDescendants: true });
    expectUnitsOnGrid(store);

    store.setSelectedItems([{ type: "unit", unitId: rootId }]);
    store.copySelected();
    store.pasteAt({ x: 333, y: 377 });
    expectUnitsOnGrid(store);
  });

  test("arranges only the selected induced hierarchy in one command", () => {
    let documentChanges = 0;
    const store = new OrgEditorStore(() => {
      documentChanges += 1;
    });
    const state = createDefaultOrgEditorState();
    const root = createOrgEditorUnitFromScratch({ name: "Root", x: 96, y: 96 });
    const child = createOrgEditorUnitFromScratch({
      name: "Child",
      parentId: root.id,
      x: 624,
      y: 456,
    });
    const unselectedChild = createOrgEditorUnitFromScratch({
      name: "Unselected child",
      parentId: child.id,
      x: 1_200,
      y: 744,
    });
    const outside = createOrgEditorUnitFromScratch({ name: "Outside", x: 2_400, y: 1_200 });
    store.loadState({ ...state, units: [root, child, unselectedChild, outside] });
    store.setSelectedItems([
      { type: "unit", unitId: root.id },
      { type: "unit", unitId: child.id },
    ]);
    const beforeSelected = store.units
      .filter((unit) => unit.id === root.id || unit.id === child.id)
      .map(({ id, x, y }) => ({ id, x, y }));
    const beforeUnselected = store.units
      .filter((unit) => unit.id === unselectedChild.id || unit.id === outside.id)
      .map(({ id, x, y }) => ({ id, x, y }));
    documentChanges = 0;

    store.applyLayoutToUnits([root.id, child.id]);

    expect(documentChanges).toBe(1);
    expect(store.selectedUnitIds).toEqual(new Set([root.id, child.id]));
    expect(
      store.units
        .filter((unit) => unit.id === unselectedChild.id || unit.id === outside.id)
        .map(({ id, x, y }) => ({ id, x, y })),
    ).toEqual(beforeUnselected);
    expect(
      store.units
        .filter((unit) => unit.id === root.id || unit.id === child.id)
        .map(({ id, x, y }) => ({ id, x, y })),
    ).not.toEqual(beforeSelected);
    expectUnitsOnGrid(store);

    store.undo();
    expect(
      store.units
        .filter((unit) => unit.id === root.id || unit.id === child.id)
        .map(({ id, x, y }) => ({ id, x, y })),
    ).toEqual(beforeSelected);
    expect(store.selectedUnitIds).toEqual(new Set([root.id, child.id]));
  });
});

describe("OrgEditorStore Employee assignments", () => {
  test("clears every manual Unit assignment as one undoable command", () => {
    const store = new OrgEditorStore();
    const employeeId = "employee-unassigned";
    const firstUnitId = store.addUnit({
      bossEmployeeId: employeeId,
      employeeIds: [employeeId],
      name: "First",
      x: 0,
      y: 0,
    });
    const secondUnitId = store.addUnit({
      employeeIds: [employeeId],
      name: "Second",
      x: 480,
      y: 0,
    });
    store.setEmployeeAssignments(employeeId, [
      { isBoss: true, position: "Lead", unitId: firstUnitId },
      { isBoss: false, position: "Engineer", unitId: secondUnitId },
    ]);
    store.clearHistory();

    store.setEmployeeAssignments(employeeId, []);

    expect(store.units.every((unit) => !unit.employeeIds.includes(employeeId))).toBe(true);
    expect(store.units.every((unit) => unit.bossEmployeeId !== employeeId)).toBe(true);
    expect(
      store.units.every((unit) =>
        unit.employeePositions.every((position) => position.employeeId !== employeeId),
      ),
    ).toBe(true);
    expect(store.undoStack).toHaveLength(1);

    store.undo();
    expect(store.units.find((unit) => unit.id === firstUnitId)).toMatchObject({
      bossEmployeeId: employeeId,
      employeeIds: [employeeId],
      employeePositions: [{ employeeId, position: "Lead" }],
    });
    expect(store.units.find((unit) => unit.id === secondUnitId)).toMatchObject({
      employeeIds: [employeeId],
      employeePositions: [{ employeeId, position: "Engineer" }],
    });

    store.redo();
    expect(store.units.every((unit) => !unit.employeeIds.includes(employeeId))).toBe(true);
  });
});

describe("OrgEditorStore Staffing Slots", () => {
  test("creates, edits, deletes, and restores a tagged nullable-name Slot as one command each", () => {
    const store = new OrgEditorStore();
    const unitId = store.addUnit({ name: "Platform", x: 0, y: 0 });
    store.clearHistory();

    const staffingSlotId = store.addStaffingSlot(unitId, {
      name: "  Platform   Engineer  ",
      tags: [{ date: "2026-10-01", tagId: "tag-platform" }],
    });
    expect(staffingSlotId).not.toBeNull();
    expect(store.units[0]?.staffingSlots).toEqual([
      {
        id: staffingSlotId,
        name: "Platform Engineer",
        tags: [{ date: "2026-10-01", tagId: "tag-platform" }],
      },
    ]);
    expect(store.undoStack).toHaveLength(1);

    if (!staffingSlotId) return;
    store.updateStaffingSlot(unitId, staffingSlotId, {
      name: null,
      tags: [],
    });
    expect(store.units[0]?.staffingSlots[0]?.name).toBeNull();
    store.undo();
    expect(store.units[0]?.staffingSlots[0]?.name).toBe("Platform Engineer");
    store.redo();
    expect(store.units[0]?.staffingSlots[0]?.name).toBeNull();

    store.deleteStaffingSlot(unitId, staffingSlotId);
    expect(store.units[0]?.staffingSlots).toEqual([]);
    store.undo();
    expect(store.units[0]?.staffingSlots[0]?.id).toBe(staffingSlotId);
  });

  test("moves selected Slots between manual and Live Units while preserving attachments", () => {
    const store = new OrgEditorStore();
    const sourceUnitId = store.addUnit({
      name: "Source",
      x: 0,
      y: 0,
    });
    const targetUnitId = store.addUnit({
      liveFilter: { ...createEmptyEmployeeLiveFilterRule(), query: "platform" },
      name: "Live target",
      x: 480,
      y: 0,
    });
    const firstSlotId = store.addStaffingSlot(sourceUnitId, {
      name: "Platform role",
      tags: [],
    });
    const secondSlotId = store.addStaffingSlot(sourceUnitId, {
      name: null,
      tags: [{ date: null, tagId: "tag-role" }],
    });
    if (!firstSlotId || !secondSlotId) throw new Error("Expected Staffing Slots.");
    const text = {
      ...createOrgEditorTextElement({ x: 800, y: 120 }),
      attachment: {
        offset: { x: 24, y: 0 },
        sourceAnchorId: "leftCenter" as const,
        target: {
          anchorId: "rightCenter" as const,
          owner: {
            staffingSlotId: firstSlotId,
            type: "staffingSlot" as const,
            unitId: sourceUnitId,
          },
        },
      },
    };
    store.addCanvasElement(text);
    store.setSelectedItems([
      { staffingSlotId: firstSlotId, type: "staffingSlot", unitId: sourceUnitId },
      { staffingSlotId: secondSlotId, type: "staffingSlot", unitId: sourceUnitId },
    ]);
    store.clearHistory();
    store.moveStaffingSlotsToUnit(
      [
        { staffingSlotId: firstSlotId, type: "staffingSlot", unitId: sourceUnitId },
        { staffingSlotId: secondSlotId, type: "staffingSlot", unitId: sourceUnitId },
      ],
      targetUnitId,
    );

    expect(store.units.find((unit) => unit.id === sourceUnitId)?.staffingSlots).toEqual([]);
    expect(store.units.find((unit) => unit.id === targetUnitId)?.staffingSlots).toMatchObject([
      { id: firstSlotId, name: "Platform role" },
      { id: secondSlotId, name: null },
    ]);
    expect(
      store.canvasElements[0]?.type === "text" && store.canvasElements[0].attachment?.target.owner,
    ).toEqual({
      staffingSlotId: firstSlotId,
      type: "staffingSlot",
      unitId: targetUnitId,
    });
    expect(store.selectedItems).toEqual([
      { staffingSlotId: firstSlotId, type: "staffingSlot", unitId: targetUnitId },
      { staffingSlotId: secondSlotId, type: "staffingSlot", unitId: targetUnitId },
    ]);
    expect(store.undoStack).toHaveLength(1);

    store.undo();
    expect(store.units.find((unit) => unit.id === sourceUnitId)?.staffingSlots).toHaveLength(2);
    store.redo();
    expect(store.units.find((unit) => unit.id === targetUnitId)?.staffingSlots).toHaveLength(2);

    const commandCount = store.undoStack.length;
    store.moveStaffingSlotsToUnit(
      [{ staffingSlotId: firstSlotId, type: "staffingSlot", unitId: targetUnitId }],
      targetUnitId,
    );
    expect(store.undoStack).toHaveLength(commandCount);

    const deletedSlotId = store.addStaffingSlot(targetUnitId, {
      name: "Deleted role",
      tags: [],
    });
    if (!deletedSlotId) throw new Error("Expected a deleted Staffing Slot.");
    const sticker = {
      ...createOrgEditorStickerElement({ x: 900, y: 240 }),
      attachment: {
        offset: { x: 12, y: 0 },
        sourceAnchorId: "leftCenter" as const,
        target: {
          anchorId: "rightCenter" as const,
          owner: {
            staffingSlotId: deletedSlotId,
            type: "staffingSlot" as const,
            unitId: targetUnitId,
          },
        },
      },
    };
    store.addCanvasElement(sticker);
    store.deleteStaffingSlot(targetUnitId, deletedSlotId);
    const detached = store.canvasElements.find((element) => element.id === sticker.id);
    expect(detached?.type === "sticker" && detached.attachment).toBeNull();
  });

  test("does not create a standalone clipboard payload for a selected Staffing Slot", () => {
    const store = new OrgEditorStore();
    const unitId = store.addUnit({ name: "Platform", x: 0, y: 0 });
    const staffingSlotId = store.addStaffingSlot(unitId, {
      name: "Role",
      tags: [],
    });
    if (!staffingSlotId) throw new Error("Expected a Staffing Slot.");
    store.setSelectedItems([{ staffingSlotId, type: "staffingSlot", unitId }]);
    store.copySelected();
    expect(store.clipboard).toBeNull();
  });
});

describe("OrgEditorStore canvas layers", () => {
  test("moves selected elements across the Unit plane while preserving order and attachments", () => {
    let documentChanges = 0;
    const store = new OrgEditorStore(() => {
      documentChanges += 1;
    });
    const state = createDefaultOrgEditorState();
    const arrow = createOrgEditorArrowElement({ x: 0, y: 0 }, { x: 100, y: 100 });
    const image = {
      ...createOrgEditorImageElement({
        dataUrl:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2R2sAAAAASUVORK5CYII=",
        intrinsicHeight: 1,
        intrinsicWidth: 1,
        point: { x: 100, y: 100 },
      }),
      layer: "behindUnits" as const,
    };
    const text = createOrgEditorTextElement({ x: 200, y: 200 });
    const sticker = {
      ...createOrgEditorStickerElement({ x: 300, y: 300 }),
      attachment: {
        offset: { x: 12, y: -8 },
        sourceAnchorId: "center" as const,
        target: {
          anchorId: "rightCenter" as const,
          owner: { elementId: text.id, type: "element" as const },
        },
      },
    };
    store.loadState({ ...state, canvasElements: [arrow, image, text, sticker] });
    store.clearHistory();
    documentChanges = 0;

    store.reorderCanvasElements([image.id, sticker.id], "front");

    expect(store.canvasElements.map(({ id }) => id)).toEqual([
      arrow.id,
      text.id,
      image.id,
      sticker.id,
    ]);
    expect(store.canvasElements.slice(-2).map(({ layer }) => layer)).toEqual([
      "aboveUnits",
      "aboveUnits",
    ]);
    expect(store.canvasElements[3]).toMatchObject({ attachment: sticker.attachment });
    expect(documentChanges).toBe(1);

    store.undo();
    expect(store.canvasElements).toEqual([arrow, image, text, sticker]);
    store.redo();
    expect(store.canvasElements.map(({ id }) => id)).toEqual([
      arrow.id,
      text.id,
      image.id,
      sticker.id,
    ]);

    store.reorderCanvasElements([image.id, sticker.id], "back");
    expect(store.canvasElements.map(({ id }) => id)).toEqual([
      image.id,
      sticker.id,
      arrow.id,
      text.id,
    ]);
    expect(store.canvasElements.slice(0, 2).map(({ layer }) => layer)).toEqual([
      "behindUnits",
      "behindUnits",
    ]);
    expect(store.canvasElements[1]).toMatchObject({ attachment: sticker.attachment });
  });

  test("applies global Front and Back to every canvas element kind", () => {
    const elements = [
      createOrgEditorTextElement({ x: 0, y: 0 }),
      createOrgEditorStickerElement({ x: 100, y: 0 }),
      createOrgEditorImageElement({
        dataUrl:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2R2sAAAAASUVORK5CYII=",
        intrinsicHeight: 1,
        intrinsicWidth: 1,
        point: { x: 200, y: 0 },
      }),
      createOrgEditorArrowElement({ x: 0, y: 100 }, { x: 200, y: 100 }),
    ];
    for (const element of elements) {
      const store = new OrgEditorStore();
      store.loadState({ ...createDefaultOrgEditorState(), canvasElements: elements });
      store.reorderCanvasElements([element.id], "front");
      expect(store.canvasElements.at(-1)).toMatchObject({
        id: element.id,
        layer: "aboveUnits",
      });
      store.reorderCanvasElements([element.id], "back");
      expect(store.canvasElements[0]).toMatchObject({
        id: element.id,
        layer: "behindUnits",
      });
    }
  });

  test("keeps Sticker format runs in one undoable history command", () => {
    const store = new OrgEditorStore();
    const sticker = createOrgEditorStickerElement({ x: 100, y: 100 });
    store.loadState({ ...createDefaultOrgEditorState(), canvasElements: [sticker] });
    store.clearHistory();
    store.updateCanvasElements(
      [sticker.id],
      (element) =>
        element.type === "sticker"
          ? {
              ...element,
              formatRuns: [
                {
                  end: element.text.length,
                  start: 0,
                  typography: {
                    color: "blue",
                    fontFamily: "Georgia",
                    fontSize: 28,
                    fontWeight: 700,
                  },
                },
              ],
            }
          : element,
      "Format Sticker text",
    );
    expect(store.canvasElements[0]).toMatchObject({
      formatRuns: [{ end: 4, start: 0, typography: { fontFamily: "Georgia" } }],
    });
    store.undo();
    expect(store.canvasElements[0]).toEqual(sticker);
    store.redo();
    expect(store.canvasElements[0]).toMatchObject({
      formatRuns: [{ typography: { fontFamily: "Georgia" } }],
    });
  });
});

describe("OrgEditorStore deletion", () => {
  test("materializes an attached element at its latest Unit anchor before deletion", () => {
    const store = new OrgEditorStore();
    const unitId = store.addUnit({ name: "Target", x: 0, y: 0 });
    const sticker = {
      ...createOrgEditorStickerElement({ x: 0, y: 0 }),
      attachment: {
        offset: { x: 12, y: -8 },
        sourceAnchorId: "center" as const,
        target: {
          anchorId: "rightCenter" as const,
          owner: { type: "unit" as const, unitId },
        },
      },
    };
    store.addCanvasElement(sticker);
    store.moveUnitsFromPositions([{ unitId, x: 0, y: 0 }], { x: 240, y: 96 });
    const target = store.units.find((unit) => unit.id === unitId);
    expect(target).toBeDefined();
    if (!target) return;
    const targetPoint = getOrgEditorRectAnchorPoint(
      { ...getOrgEditorUnitBounds(target), rotation: 0 },
      "rightCenter",
    );

    store.setSelectedItems([{ type: "unit", unitId }]);
    store.deleteSelected();

    const remaining = store.canvasElements[0];
    expect(remaining?.type).toBe("sticker");
    if (remaining?.type !== "sticker") return;
    expect(remaining.attachment).toBeNull();
    expect(getOrgEditorCanvasElementAnchorPoint(remaining, "center")).toEqual({
      x: targetPoint.x + 12,
      y: targetPoint.y - 8,
    });
    store.undo();
    expect(store.units.some((unit) => unit.id === unitId)).toBe(true);
    expect(
      store.canvasElements[0]?.type === "sticker" && store.canvasElements[0].attachment,
    ).not.toBe(null);
  });

  test("deletes overlapping ancestor selections once and materializes surviving Live dependencies", () => {
    const store = new OrgEditorStore();
    const employeeId = "employee-visible";
    const rootId = store.addUnit({ employeeIds: [employeeId], name: "Root", x: 0, y: 0 });
    const childId = store.addUnit({ name: "Child", parentId: rootId, x: 0, y: 240 });
    const otherId = store.addUnit({ name: "Other", x: 720, y: 0 });
    const liveId = store.addUnit({
      liveFilter: {
        ...createEmptyEmployeeLiveFilterRule(),
        selectedUnitIds: [rootId],
      },
      name: "Dependent Live",
      x: 1080,
      y: 0,
    });
    store.synchronizeLiveResolution(new Map([[liveId, [employeeId]]]));
    store.toggleUnitDistributionMode(rootId);
    store.toggleUnitDistributionMode(childId);
    store.setSelectedItems([
      { type: "unit", unitId: rootId },
      { type: "unit", unitId: childId },
      { type: "unit", unitId: otherId },
    ]);

    store.deleteSelected();

    expect(store.units).toHaveLength(1);
    expect(store.units[0]).toMatchObject({
      employeeIds: [employeeId],
      id: liveId,
      liveFilter: null,
    });
    expect(store.selectedItems).toEqual([]);
    expect(store.distributionModeUnitIds).toEqual([]);

    store.undo();
    expect(new Set(store.units.map((unit) => unit.id))).toEqual(
      new Set([rootId, childId, otherId, liveId]),
    );
  });

  test("toggles distribution mode without structural history or document writes", () => {
    let documentChanges = 0;
    const store = new OrgEditorStore(() => {
      documentChanges += 1;
    });
    const unitId = store.addUnit({ name: "Source", x: 0, y: 0 });
    store.clearHistory();
    documentChanges = 0;

    store.toggleUnitDistributionMode(unitId);

    expect(store.distributionModeUnitIds).toEqual([unitId]);
    expect(store.canUndo).toBe(false);
    expect(documentChanges).toBe(0);
  });
});

describe("OrgEditorStore Unit notes", () => {
  test("saves a normalized note in one command and supports Undo and Redo", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-03T12:00:00.000Z"));
    let documentChanges = 0;
    const store = new OrgEditorStore(() => {
      documentChanges += 1;
    });
    const unitId = store.addUnit({ name: "Platform", x: 0, y: 0 });
    const originalUpdatedAt = store.units[0]?.updatedAt;
    vi.setSystemTime(new Date("2026-09-03T12:00:01.000Z"));
    documentChanges = 0;

    store.setUnitNoteMarkdown(unitId, "# Scope\r\n\r\n- Own the API");

    expect(documentChanges).toBe(1);
    expect(store.units[0]?.noteMarkdown).toBe("# Scope\n\n- Own the API");
    expect(store.units[0]?.updatedAt).not.toBe(originalUpdatedAt);
    expect(store.canUndo).toBe(true);

    store.undo();
    expect(store.units[0]?.noteMarkdown).toBe("");
    store.redo();
    expect(store.units[0]?.noteMarkdown).toBe("# Scope\n\n- Own the API");
    vi.useRealTimers();
  });

  test("does not mutate a Unit for an oversized note", () => {
    const store = new OrgEditorStore();
    const unitId = store.addUnit({ name: "Platform", x: 0, y: 0 });
    const before = store.createState();

    expect(() =>
      store.setUnitNoteMarkdown(unitId, "x".repeat(ORG_EDITOR_UNIT_NOTE_MAX_UTF8_BYTES + 1)),
    ).toThrow("64 KiB");
    expect(store.createState()).toEqual(before);
  });
});

test("retains only touched rows for a hundred movements and supports branching", () => {
  const store = new OrgEditorStore();
  const units = Array.from({ length: 200 }, (_, i) =>
    createOrgEditorUnitFromScratch({ name: "Team", x: i * 400, y: 0 }),
  );
  const first = units[0];
  if (!first) throw new Error();
  store.loadState({
    ...createDefaultOrgEditorState(),
    units,
    canvasElements: [createOrgEditorTextElement({ x: 0, y: 0 })],
  });
  for (let i = 0; i < 105; i++) store.moveUnits([first.id], { x: 0, y: 48 });
  expect(store.undoStack).toHaveLength(100);
  for (const entry of store.undoStack) {
    if (entry.type !== "rows") throw new Error();
    expect(entry.units).toHaveLength(1);
    expect(entry.canvasElements).toHaveLength(0);
  }
  const final = store.createState();
  for (let i = 0; i < 100; i++) store.undo();
  for (let i = 0; i < 100; i++) store.redo();
  expect(store.createState()).toEqual(final);
  store.undo();
  store.moveUnits([first.id], { x: 0, y: -48 });
  expect(store.redoStack).toHaveLength(0);
});
test("undoes a canvas edit across a structural snapshot without retaining other elements", () => {
  const editor = new OrgEditorStore();
  const first = editor.addCanvasElement(createOrgEditorTextElement({ x: 0, y: 0 }));
  editor.addCanvasElement(createOrgEditorStickerElement({ x: 100, y: 100 }));
  const before = editor.createState();
  editor.updateCanvasElements([first], (element) => ({ ...element, x: 50 }));
  expect(editor.undoStack.at(-1)).toMatchObject({
    type: "rows",
    units: [],
    canvasElements: [{ index: 0 }],
  });
  const after = editor.createState();
  editor.addUnit({ x: 10, y: 10, name: "New" });
  editor.undo();
  editor.undo();
  expect(editor.canvasElements).toEqual(before.canvasElements);
  editor.redo();
  expect(editor.canvasElements).toEqual(after.canvasElements);
});
