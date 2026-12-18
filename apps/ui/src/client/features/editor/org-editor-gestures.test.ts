import { expect, test } from "vitest";
import {
  createOrgEditorTextElement,
  getOrgEditorCanvasElementBounds,
} from "@/lib/org-editor-canvas";
import { getCanvasElementDragPreview } from "./gestures";

test("successive drag samples apply to the original snapshot without mutating it", () => {
  const element = createOrgEditorTextElement({ x: 100, y: 200 });
  const before = structuredClone(element);
  const source = {
    type: "canvasElement" as const,
    sourceElements: [element],
    elementIds: [element.id],
    startUnitPositions: [],
    startCanvasPoint: { x: 20, y: 30 },
    currentScreenPoint: { x: 0, y: 0 },
    startScreenPoint: { x: 0, y: 0 },
    startViewport: { x: 0, y: 0, scale: 1 },
    sourceBounds: getOrgEditorCanvasElementBounds(element),
    handle: { type: "move" as const },
    preserveAspectRatio: false,
    selectOnClick: null,
  };
  const first = getCanvasElementDragPreview(source, { x: 30, y: 60 });
  const next = getCanvasElementDragPreview(source, { x: 25, y: 45 });
  expect(first[0]).toMatchObject({ x: before.x + 10, y: before.y + 30 });
  expect(next[0]).toMatchObject({ x: before.x + 5, y: before.y + 15 });
  expect(element).toEqual(before);
});
