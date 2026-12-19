import { expect, test } from "vitest";
import { createOrgEditorUnitFromScratch } from "@/lib/org-editor";
import { getPrimaryOrgEditorRootUnit, pinnedUnits } from "./candidates";

const unit = (id: string, x: number, y: number) =>
  createOrgEditorUnitFromScratch({ id, x, y, name: id });
test("chooses the deepest root before using the layout axis to break ties", () => {
  const left = unit("left", 0, 200);
  const top = unit("top", 200, 0);
  const child = { ...unit("child", 400, 400), parentId: top.id };
  expect(getPrimaryOrgEditorRootUnit([], "topDown")).toBeNull();
  expect(getPrimaryOrgEditorRootUnit([top, left], "leftRight")).toBe(left);
  expect(getPrimaryOrgEditorRootUnit([left, top], "topDown")).toBe(top);
  expect(getPrimaryOrgEditorRootUnit([left, top, child], "leftRight")).toBe(top);
});
test("pins an offscreen connection origin only during the gesture and deduplicates other candidates", () => {
  const point = { x: 0, y: 0 };
  const fixed = { contextMenu: null, exportUnitId: "unit", searchPinnedUnitId: "unit" };
  const result = pinnedUnits({
    ...fixed,
    dragState: {
      type: "connection",
      startViewport: { ...point, scale: 1 },
      unitId: "source",
      startScreenPoint: point,
      currentScreenPoint: point,
    },
  });
  expect(result).toEqual(new Set(["source", "unit"]));
  expect(pinnedUnits({ ...fixed, dragState: null })).toEqual(new Set(["unit"]));
});
