import { expect, it } from "vitest";
import { layout, snapshot } from "./adapter";
import names from "./identifiers.json";

it("projects standard directory names and shared history across editions", async () => {
  const person = "00000001-0000-4000-8000-000000000001";
  const employee = "00000002-0000-4000-8000-000000000001";
  const data = {
    ["Catalog_" + names.Employees]: [{ Ref_Key: employee, [names.Person_Key]: person }],
    ["Catalog_" + names.Individuals]: [
      { Ref_Key: person, [names.FirstName]: "Avery", [names.LastName]: "Stone", Other: "ignored" },
    ],
    ["InformationRegister_" + names.EmploymentHistory]: [
      { [names.Employee_Key]: employee, Period: "2023-09-30T00:00:00", [names.Event]: names.start },
    ],
  };
  const schema = new Map(
    Object.entries(data).map(([key, rows]) => [key, new Set(Object.keys(rows[0] ?? {}))]),
  );
  expect(layout(schema, "erp").capability).toBe("history");
  const result = await snapshot(
    {
      metadata: async () => schema,
      rows: async (entity, fields) => {
        expect(fields).not.toContain("Other");
        return data[entity] ?? [];
      },
    },
    "zup",
  );
  expect(result.people[0]).toMatchObject({
    key: person,
    values: { FirstName: "Avery", LastName: "Stone" },
    ended: false,
  });
});
