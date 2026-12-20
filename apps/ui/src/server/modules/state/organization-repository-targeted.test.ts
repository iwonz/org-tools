import { readFile } from "node:fs/promises";
import type { OrganizationDocument } from "@org-tools/types";
import type { PoolClient } from "pg";
import { expect, it, vi } from "vitest";
import {
  overlayMove,
  overlayRecord,
  overlayView,
  singleEdit,
  targetedCommand,
} from "@/lib/modules/state";
import { createOrgEditorTextElement } from "@/lib/org-editor-canvas";
import { parseOrganizationDocument } from "@/lib/org-file";
import { moveUnit, parseCommand, persistDocument } from "@/server/modules/state";

async function fixture() {
  const raw = JSON.parse(
    await readFile("packages/screenshots/fixtures/synthetic-state.json", "utf8"),
  );
  return parseOrganizationDocument(raw.organization);
}
const baseline = (projection: OrganizationDocument, isSuperAdmin = true) => ({
  access: { isSuperAdmin },
  projection,
  organizationRevision: 13,
  securityRevision: 9,
});

it("keeps a single edit independent of the other 19,999 employees and their photos", async () => {
  const base = await fixture();
  const person = base.employees[0];
  if (!person) throw new Error();
  base.employees = Array.from({ length: 20000 }, (_, i) => ({
    ...person,
    id: `10000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    avatarBase64Url: "data:image/png;base64," + "A".repeat(256),
  }));
  const index = 19999;
  const previous = base.employees[index];
  if (!previous) throw new Error();
  const next = { ...base, employees: [...base.employees] };
  next.employees[index] = {
    ...previous,
    firstName: "Robin",
    avatarBase64Url: previous.avatarBase64Url,
  };
  const command = targetedCommand(base, next, baseline(base, false));
  if (command?.type !== "organization.edit") throw new Error();
  expect(parseCommand(command)).toEqual(command);
  expect(command.edit.retainAvatar).toBe(true);
  expect(JSON.stringify(command)).not.toContain("base64,");
  expect(Buffer.byteLength(JSON.stringify(command))).toBeLessThan(2048);
  expect(overlayRecord(base, command.edit).employees[index]).toEqual(next.employees[index]);
  expect(base.employees[index]).toEqual(previous);
  expect(() => overlayRecord(base, { ...command.edit, index: 0 })).toThrow();
  for (const edit of [
    { ...command.edit, index: -1 },
    { ...command.edit, collection: "settings" },
    { ...command.edit, extra: true },
  ]) {
    expect(() => parseCommand({ ...command, edit })).toThrow();
  }
  const query = vi.fn().mockResolvedValue({ rowCount: 1, rows: [{ cache_epoch: "50" }] });
  expect(await persistDocument({ query } as unknown as PoolClient, base, next, 14, true)).toBe(
    "50",
  );
  expect(query).toHaveBeenCalledTimes(1);
  const [sql, args] = query.mock.calls[0] ?? [];
  expect(sql).toContain("jsonb_set");
  expect(args[0]).toEqual(["employees", String(index)]);
  expect(JSON.stringify(args)).not.toContain("base64,");
  expect(JSON.parse(args[1])).toEqual({ ...next.employees[index], avatarBase64Url: null });
});

it("keeps reorders, multiple replacements and structural changes on the full path", async () => {
  const before = await fixture();
  const next = structuredClone(before);
  const first = next.tags[0];
  if (!first) throw new Error();
  first.label = "New label";
  const edit = singleEdit(before, next);
  if (!edit) throw new Error();
  expect(overlayRecord(before, edit)).toEqual(next);
  expect(singleEdit(before, { ...next, employees: [...next.employees].reverse() })).toBeNull();
  expect(singleEdit(before, { ...next, views: [] })).toBeNull();
  expect(
    singleEdit(before, {
      ...next,
      employeeDisplayLineGaps: { ...next.employeeDisplayLineGaps, employees: 99 },
    }),
  ).toBeNull();
  expect(
    singleEdit(before, {
      ...next,
      employees: next.employees.map((e) => ({ ...e, firstName: "Robin" })),
    }),
  ).toBeNull();
});

it("restricts the scalar move to one Unit and verifies both database identifiers", async () => {
  const before = await fixture();
  const next = structuredClone(before);
  const unit = next.views[0]?.structure.units[0];
  if (!unit) throw new Error();
  unit.x += 7;
  unit.updatedAt = "2026-10-10T00:00:00.000Z";
  const command = targetedCommand(before, next, baseline(before));
  if (command?.type !== "organization.move") throw new Error();
  expect(parseCommand(command)).toEqual(command);
  expect(Buffer.byteLength(JSON.stringify(command))).toBeLessThan(512);
  const { move } = command;
  expect(overlayMove(before, move)).toEqual(next);
  for (const change of [
    { unitIndex: -1 },
    { viewId: "unknown" },
    { x: Infinity },
    { updatedAt: "today" },
    { parentId: null },
  ]) {
    expect(() => parseCommand({ ...command, move: { ...move, ...change } })).toThrow();
  }
  expect(targetedCommand(before, next, baseline(before, false))?.type).toBe("organization.view");
  unit.name = "New name";
  expect(targetedCommand(before, next, baseline(before))?.type).toBe("organization.view");
  const query = vi.fn().mockResolvedValue({ rowCount: 0 });
  await expect(moveUnit({ query } as unknown as PoolClient, move, 14)).rejects.toThrow(SyntaxError);
  expect(query).toHaveBeenCalledTimes(1);
  expect(query.mock.calls[0]?.[1].slice(-2)).toEqual([move.viewId, move.unitId]);
  expect(query.mock.calls[0]?.[0]).not.toMatch(/avatar|SELECT/iu);
});

it.each(["canvas.update", "canvas.delete", "unit.update", "view.settings"])(
  "round trips %s on a closed authorized path",
  async (kind) => {
    const before = await fixture();
    const view = before.views[0];
    if (!view) throw new Error();
    view.structure.canvasElements.push(createOrgEditorTextElement({ x: 10, y: 10 }));
    const next = structuredClone(before);
    const structure = next.views[0]?.structure;
    const element = structure?.canvasElements.at(-1);
    const unit = structure?.units[0];
    if (!structure || !element || !unit) throw new Error();
    if (kind === "canvas.update" && element.type === "text") element.text = "Updated";
    if (kind === "canvas.delete") structure.canvasElements.pop();
    if (kind === "unit.update") unit.name = "Studio";
    if (kind === "view.settings")
      structure.settings.showTagCloud = !structure.settings.showTagCloud;
    const command = targetedCommand(before, next, baseline(before, false));
    if (command?.type !== "organization.view") throw new Error();
    expect(command.change.kind).toBe(kind);
    expect(Buffer.byteLength(JSON.stringify(command))).toBeLessThan(5120);
    expect(parseCommand(command)).toEqual(command);
    expect(overlayView(before, command.change)).toEqual(next);
    const query = vi.fn().mockResolvedValue({ rowCount: 1, rows: [{ cache_epoch: "50" }] });
    await persistDocument({ query } as unknown as PoolClient, before, next, 14, true);
    const params = query.mock.calls[0]?.[1];
    expect(params[0].slice(0, 3)).toEqual(["views", "0", "structure"]);
    expect(params[1] === null).toBe(kind === "canvas.delete");
    expect(Buffer.byteLength(JSON.stringify(params))).toBeLessThan(5120);
    expect(() => overlayView(before, { ...command.change, viewId: crypto.randomUUID() })).toThrow();
    for (const extra of [{ viewIndex: -1 }, { kind: "unknown" }, { path: "units" }])
      expect(() => parseCommand({ ...command, change: { ...command.change, ...extra } })).toThrow();
  },
);
