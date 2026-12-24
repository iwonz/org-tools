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

it("prevents unconfirmed exits, protects administrators and respects review policies", async () => {
  const { decide } = await import("./lifecycle");
  const history: Snapshot = {
    ...data,
    capability: "history",
    people: [
      {
        ...person,
        employments: ["one"],
        jobs: [{ id: "one", org: "", department: "", position: "", leader: false }],
      },
    ],
  };
  const settings = setup(history, org, null).plan;
  const initial = decide("a", history, org, settings, [], [], true);
  const local = { ...org, employees: initial.employees };
  const exit: Snapshot = { ...history, people: [{ ...person, ended: true, employments: ["one"] }] };
  const run = (
    input: Snapshot,
    policy: "auto" | "review" | "ignore",
    manual: boolean,
    role = "employee",
  ) =>
    decide(
      "a",
      input,
      local,
      { ...settings, actions: { ...settings.actions, termination: policy } },
      initial.updates,
      [{ id: "account", employee_id: local.employees[0]?.id ?? "", role, status: "active" }],
      manual,
    );
  expect(run(exit, "auto", false).disable).toEqual(["account"]);
  expect(run(exit, "review", false).updates).toHaveLength(0);
  expect(run(exit, "review", true).disable).toHaveLength(1);
  expect(run(exit, "ignore", true).disable).toHaveLength(0);
  expect(run(exit, "auto", true, "superAdmin").disable).toHaveLength(0);
  expect(run({ ...exit, people: [{ ...person, ended: true }] }, "auto", true).disable).toHaveLength(
    0,
  );
  expect(run({ ...exit, people: [] }, "auto", false).summary.skipped).toBe(1);
  const changed = structuredClone(history);
  const job = changed.people[0]?.jobs[0];
  if (!job) throw new Error();
  job.position = "Analyst";
  expect(
    decide(
      "a",
      changed,
      local,
      { ...settings, actions: { ...settings.actions, transfer: "review" } },
      initial.updates,
      [],
      false,
    ).summary.skipped,
  ).toBe(1);
});

it("keeps local teams, custom views and layout while detecting divergent managed membership", async () => {
  const { structure } = await import("./structure");
  const { attach, employees } = reconcile("a", data, org, plan, []);
  const first = org.views[0];
  if (!first) throw new Error();
  const custom = { ...first, id: crypto.randomUUID(), kind: "custom" as const, name: "Local" };
  const local = { ...org, employees, views: [first, custom] };
  const team = { id: "root", name: "Studio", org: "", parent: "" };
  const job = { id: "one", department: "root", position: "Analyst", leader: true, org: "" };
  const history: Snapshot = {
    ...data,
    capability: "history",
    structure: true,
    leadership: true,
    units: [team],
    people: [{ ...person, jobs: [job] }],
  };
  expect(structure(local, history, attach, [], false, true, false).views).toBe(local.views);
  const initial = structure(local, history, attach, [], true, true, false);
  expect(initial.held).toBe(false);
  expect(initial.views[1]).toBe(custom);
  const system = initial.views[0];
  const unit = system?.structure.units[0];
  if (!unit || !system) throw new Error();
  const retained = { ...unit, id: crypto.randomUUID(), name: "Existing", bossEmployeeId: null };
  const edited = { ...unit, x: 1500, noteMarkdown: "Local", name: "Local edit" };
  const changed = {
    ...local,
    views: [{ ...system, structure: { ...system.structure, units: [retained, edited] } }, custom],
  };
  expect(structure(changed, history, attach, initial.managed, true, false, false).held).toBe(true);
  const override = structure(changed, history, attach, initial.managed, true, true, false);
  expect(override.changes[0]?.override).toBe(true);
  expect(override.views[0]?.structure.units[0]).toBe(retained);
  expect(override.views[0]?.structure.units[1]).toMatchObject({
    x: 1500,
    name: "Studio",
    noteMarkdown: "Local",
    id: unit.id,
  });
  expect(override.views[1]).toBe(custom);
  expect(
    structure(
      { ...changed, views: override.views },
      history,
      attach,
      override.managed,
      true,
      false,
      false,
    ).changes,
  ).toHaveLength(0);
  expect(
    structure(
      local,
      { ...history, units: [{ ...team, parent: "root" }] },
      attach,
      [],
      true,
      true,
      false,
    ).held,
  ).toBe(true);
  expect(structure(local, history, attach, [], true, true, true).held).toBe(true);
  const clash = {
    ...history,
    people: [...history.people, { ...person, key: "other", jobs: [job] }],
  };
  expect(
    structure(
      local,
      clash,
      [...attach, { source_id: "a", person_id: "other", employee_id: crypto.randomUUID() }],
      [],
      true,
      true,
      false,
    ).held,
  ).toBe(true);
  expect(() => parsePlan({ ...plan, syncTeams: true }, data, org)).toThrow();
});
