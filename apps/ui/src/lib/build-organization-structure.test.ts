import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import {
  buildOrganizationStructureWithResolution,
  createUnitMemberships,
} from "@/lib/build-organization-structure";
import { createDefaultOrgEditorState, createOrgEditorUnitFromScratch } from "@/lib/org-editor";
import { parseOrganizationDocument } from "@/lib/org-file";

it("visits each position once on wide teams and preserves first assignments", () => {
  const unit = createOrgEditorUnitFromScratch({ name: "Wide", x: 0, y: 0 });
  const ids = Array.from({ length: 4000 }, () => crypto.randomUUID());
  const lead = ids[0];
  if (!lead) throw new Error();
  unit.employeeIds = [...ids, lead];
  unit.bossEmployeeId = lead;
  let reads = 0;
  unit.employeePositions = ids
    .slice()
    .reverse()
    .map((id) => ({
      get employeeId() {
        reads++;
        return id;
      },
      position: id === lead ? null : id,
    }));
  unit.employeePositions.push({ employeeId: lead, position: "Later" });
  const result = createUnitMemberships({ ...createDefaultOrgEditorState(), units: [unit] });
  expect(reads).toBe(ids.length);
  expect(result.map((m) => m.employeeId)).toEqual(ids);
  expect(result[0]).toMatchObject({ isBoss: true, position: null });
  expect(result[1]?.position).toEqual(ids[1]);
});
it("preserves stable English numeric ordering of employee names", async () => {
  const raw = JSON.parse(
    await readFile("packages/screenshots/fixtures/synthetic-state.json", "utf8"),
  );
  const org = parseOrganizationDocument(raw.organization);
  const person = org.employees[0];
  if (!person) throw new Error();
  const employees = ["Taylor 11", "Taylor 2", "taylor 2", "Alex"].map((firstName) => ({
    ...person,
    id: crypto.randomUUID(),
    firstName,
  }));
  const { structure } = buildOrganizationStructureWithResolution(
    employees,
    createDefaultOrgEditorState(),
  );
  expect(structure.indexes.employeesByName.map((e) => e.id)).toEqual([
    employees[3]?.id,
    employees[1]?.id,
    employees[2]?.id,
    employees[0]?.id,
  ]);
});
