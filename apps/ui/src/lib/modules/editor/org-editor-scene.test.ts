import type { OrgEditorUnit } from "@org-tools/types";
import { expect, test } from "vitest";
import { hierarchyPath, sceneAnchor } from "@/lib/modules/editor";
import { getOrgEditorExportConnectionPath } from "@/lib/org-editor-export";

const unit: OrgEditorUnit = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Studio",
  parentId: null,
  x: 20,
  y: 40,
  order: 0,
  bossEmployeeId: null,
  collapsed: false,
  employeeIds: [],
  employeePositions: [],
  liveFilter: null,
  noteMarkdown: "",
  staffingSlots: [],
  createdAt: "",
  updatedAt: "",
};
const child = {
  ...unit,
  id: "00000000-0000-4000-8000-000000000002",
  parentId: unit.id,
  x: 400,
  y: 500,
};
const employeeId = "00000000-0000-4000-8000-000000000003";
const slot = { id: "00000000-0000-4000-8000-000000000004", name: null, tags: [] };
const layout = () => ({
  rows: [
    { type: "employee" as const, key: "e", employeeId },
    { type: "staffingSlot" as const, key: "s", staffingSlot: slot },
  ],
  heights: [72, 40],
  offsets: [0, 80],
});
const employee = { type: "employee" as const, employeeId, unitId: unit.id };
const staffingSlot = { type: "staffingSlot" as const, staffingSlotId: slot.id, unitId: unit.id };

test.each([
  ["leftRight", "M 300 140 C 350 140, 350 580, 400 580"],
  ["topDown", "M 160 240 C 160 370, 540 370, 540 500"],
] as const)("shares %s paths with PNG using the selected heights", (layoutMode, expected) => {
  expect(
    hierarchyPath(
      layoutMode,
      { ...unit, width: 280, height: 200 },
      { ...child, width: 280, height: 160 },
    ),
  ).toBe(expected);
  expect(
    getOrgEditorExportConnectionPath({
      layoutMode,
      employeeById: new Map(),
      parentUnit: unit,
      unit: child,
      parentUnitHeight: 200,
      unitHeight: 160,
    }),
  ).toBe(expected);
});

test("measures the visible row edges including the Unit border and layout offsets", () => {
  expect(sceneAnchor({ owner: employee, anchorId: "leftCenter" }, unit, 300, layout)).toEqual({
    x: 29,
    y: 165,
  });
  expect(sceneAnchor({ owner: staffingSlot, anchorId: "rightCenter" }, unit, 300, layout)).toEqual({
    x: 291,
    y: 229,
  });
});
test("uses the collapsed edge only for retained rows and never falls back to a different source", () => {
  const ref = { owner: staffingSlot, anchorId: "rightCenter" as const };
  const collapsed = { ...unit, collapsed: true };
  expect(sceneAnchor(ref, collapsed, 100, layout)).toEqual({ x: 300, y: 90 });
  expect(sceneAnchor(ref, collapsed, 100, () => ({ ...layout(), rows: [] }))).toBeNull();
  expect(sceneAnchor(ref, child, 100, layout)).toBeNull();
  expect(sceneAnchor({ ...ref, anchorId: "center" }, unit, 100, layout)).toBeNull();
});
