import { once } from "node:events";
import { afterAll, beforeAll, expect, it } from "vitest";
import { layout, snapshot } from "@/server/modules/integrations/adapter";
import { Reader, schemaFrom } from "@/server/modules/integrations/odata";
import { apply, directory, metadata, profiles, sets } from "./model.mjs";
import { probe } from "./probe.mjs";
import { simulator } from "./server.mjs";

const service = simulator();
let base;
beforeAll(async () => {
  service.listen(0, "127.0.0.1");
  await once(service, "listening");
  base = `http://127.0.0.1:${service.address().port}`;
});
afterAll(() => service.close());

it.each(Object.keys(profiles))("pages %s and simulates events and failures", async (p) => {
  const path = `${base}/${p}`;
  const get = (name) => fetch(`${path}/odata/standard.odata/${name}`);
  const post = (action, params = {}) =>
    fetch(path, {
      method: "POST",
      headers: { origin: base },
      redirect: "manual",
      body: new URLSearchParams({ action, index: "1", date: "2030-01-01", ...params }),
    });
  expect(await (await fetch(path)).text()).toContain("Undo last change");
  expect(await (await get("$metadata")).text()).toContain(profiles[p]);
  expect((await post("reset", { size: "20000" })).status).toBe(303);
  const first = await (await get("Catalog_Employees?$select=Code&$top=500")).json();
  expect(first.value).toHaveLength(500);
  expect((await (await fetch(base + first["odata.nextLink"])).json()).value[0]).toEqual({
    Code: "501",
  });
  expect(await (await get("Catalog_Employees/$count")).text()).toBe("20000");
  await post("reset", { size: "1" });
  for (const action of [
    "transfer",
    "lead",
    "promote",
    "rename",
    "additional",
    "terminate",
    "rehire",
    "hire",
  ])
    expect((await post(action)).status).toBe(303);
  const jobs = await (await get("Catalog_Employees")).json();
  expect(jobs.value).toHaveLength(4);
  expect(jobs.value[2].Person_Key).toEqual(jobs.value[0].Person_Key);
  expect(jobs.value[2].Ref_Key).not.toEqual(jobs.value[0].Ref_Key);
  expect((await post("cancel")).status).toBe(303);
  expect((await post("reset", { size: "0" })).status).toBe(400);
  expect(await (await get("Catalog_Employees/$count")).text()).toBe("3");
  const history = (await (await get(profiles[p])).json()).value;
  expect(history.at(-2).Event).toBe("terminate");
  expect(history[3]).toMatchObject({ Leader: true, Position: "Senior analyst" });
  expect((await fetch(path, { method: "POST" })).status).toBe(403);
  await post("fault", { fault: "unavailable" });
  expect((await get("$metadata")).status).toBe(503);
  await post("fault", { fault: "truncated" });
  await expect((await get("Catalog_Individuals")).json()).rejects.toThrow();
  await post("fault", { fault: "changed" });
  expect(await (await get("$metadata")).text()).not.toContain("Catalog_Employees");
  await post("fault", { fault: "empty" });
  expect((await (await get("Catalog_Employees")).json()).value).toEqual([]);
  await post("fault", { fault: "partial" });
  expect((await get("Catalog_Employees?$skip=1")).status).toBe(503);
  await post("reset", { size: "1" });
  expect(await (await get("Catalog_Employees/$count")).text()).toBe("1");
});
it("rejects invalid, impossible and retrograde dates without mutation", () => {
  const d = directory("erp");
  for (const date of ["x", "2025-02-29", "2019-01-01"])
    expect(() => apply(d, { action: "terminate", index: 1, date })).toThrow();
  expect(d.history).toHaveLength(12);
});
it("reads metadata only and reports counts without names or secrets", async () => {
  const input = {
    url: "https://example.test/odata/standard.odata",
    user: "example",
    password: "fictional",
  };
  expect(
    await probe(input, async (url, options) => {
      expect(url.pathname).toBe("/odata/standard.odata/$metadata");
      expect(options.redirect).toBe("error");
      return new Response(metadata(directory("erp")));
    }),
  ).toEqual({ catalogs: 4, entities: 5, registers: 1 });
  await expect(probe({ ...input, url: "http://example.test" })).rejects.toThrow();
  await expect(probe(input, async () => new Response("<html>"))).rejects.toThrow();
});
it.each(Object.entries(profiles))(
  "reads complete %s contracts through the product OData client",
  async (p, register) => {
    const path = `${base}/${p}`;
    const update = (data) =>
      fetch(path, {
        method: "POST",
        headers: { origin: base },
        redirect: "manual",
        body: new URLSearchParams(data),
      });
    await update({ action: "reset", size: "1001" });
    const reader = new Reader(`${path}/odata/standard.odata`);
    expect((await reader.metadata()).get(register)?.has("Employee_Key")).toBe(true);
    expect(await reader.rows("Catalog_Employees", ["Code"])).toHaveLength(1001);
    const data = await snapshot(reader, "auto");
    expect(data.people).toHaveLength(1001);
    expect(data.units).toHaveLength(3);
    expect(data.people[0].values).toMatchObject({
      Email: "avery1@example.test",
      Position: "Analyst",
      Department: "Operations",
    });
    await update({ fault: "partial" });
    await expect(reader.rows("Catalog_Employees", ["Code"])).rejects.toThrow();
    await update({ action: "reset", size: "12" });
  },
);
function transport(d) {
  return { metadata: async () => schemaFrom(metadata(d)), rows: async (entity) => sets(d)[entity] };
}
it.each(Object.keys(profiles))("resolves dated and simultaneous %s jobs", async (profile) => {
  const d = directory(profile, 1);
  const view = (day) => snapshot(transport(d), profile, day);
  apply(d, { index: 1, action: "additional", date: "2024-01-01" });
  apply(d, { index: 1, action: "terminate", date: "2024-01-02" });
  apply(d, { index: 2, action: "terminate", date: "2024-01-03" });
  expect((await view("2023-12-01")).people[0].jobs).toHaveLength(1);
  expect((await view("2024-01-02")).people[0].jobs).toHaveLength(2);
  expect((await view("2024-01-03")).people[0].ended).toBe(false);
  expect((await view("2024-01-04")).people[0].ended).toBe(true);
  apply(d, { index: 2, action: "rehire", date: "2024-01-07" });
  expect((await view("2024-01-07")).people[0].jobs).toHaveLength(1);
  const schema = schemaFrom(metadata(d));
  schema.delete(profiles[profile]);
  expect(layout(schema, "auto").capability).toBe("directory");
  schema.delete("Catalog_Employees");
  expect(layout(schema, profile).capability).toBe("unsupported");
});
it("fails closed on incomplete or conflicting event streams", async () => {
  const d = directory("erp");
  d.history.push({ ...d.history[0] });
  await expect(snapshot(transport(d), "auto")).rejects.toThrow();
  d.history.pop();
  d.history[0].Event = "other";
  await expect(snapshot(transport(d), "auto")).rejects.toThrow();
  d.history.shift();
  await expect(snapshot(transport(d), "auto")).rejects.toThrow();
});
