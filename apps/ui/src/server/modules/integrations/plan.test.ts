import { expect, it } from "vitest";
import { createBlankOrgToolsState } from "@/lib/org-file";
import type { Snapshot } from "./adapter";
import { parsePlan, reconcile, setup } from "./plan";

const org = createBlankOrgToolsState().organization;
const values = { FirstName: "Jo", LastName: "Reed", Email: "jo@example.test" };
const person = { key: "person", values, ended: false, jobs: [], employments: [] };
const data: Snapshot = {
  people: [person],
  units: [],
  organizations: [],
  structure: false,
  capability: "directory",
  keys: Object.keys(values),
};
const plan = parsePlan(setup(data, org, null).plan, data, org);
it("keeps stable bindings, does not rebind missing targets and isolates owners", () => {
  const { attach, employees } = reconcile("a", data, org, plan, []);
  expect(attach).toHaveLength(1);
  const directory = { ...org, employees };
  expect(reconcile("a", data, directory, plan, attach).summary.rows[0]?.status).toBe("linked");
  expect(reconcile("b", data, directory, plan, attach).summary.skipped).toBe(1);
  expect(reconcile("a", data, org, plan, attach).summary.skipped).toBe(1);
  const renamed = { ...data, people: [{ ...person, values: { ...values, FirstName: "Pat" } }] };
  const next = reconcile("a", renamed, directory, plan, attach);
  expect(next.employees[0]).toMatchObject({ id: employees[0]?.id, firstName: "Pat" });
});
it("withholds both sides of a duplicate and rejects forged rule changes", () => {
  const pair = { ...data, people: [person, { ...person, key: "other" }] };
  expect(reconcile("a", pair, org, plan, []).summary.skipped).toBe(2);
  for (const change of [
    { capability: "history" },
    { mapping: [["Email", "id"]] },
    { mapping: [["Missing", "email"]] },
    { rules: { groups: [["phone"]], updateExisting: true } },
  ])
    expect(() => parsePlan({ ...plan, ...change }, data, org)).toThrow();
});
