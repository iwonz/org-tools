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
