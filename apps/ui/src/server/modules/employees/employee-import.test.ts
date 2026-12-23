import { describe, expect, it } from "vitest";
import { createBlankOrgToolsState, parseOrganizationDocument } from "@/lib/org-file";
import { prepareEmployeeImport } from "./index";

const base = createBlankOrgToolsState().organization;
const command = {
  type: "employee.import" as const,
  expectedOrganizationRevision: 1,
  expectedSecurityRevision: 1,
  rules: { phone: false, username: false, updateExisting: true },
  rows: [{ firstName: "Jo", email: "jo@example.test" }],
};

describe("employee import commit", () => {
  it("preserves identities and appends new UUIDs in one valid document", () => {
    const original = prepareEmployeeImport(command, base).employees;
    const changes = prepareEmployeeImport(
      { ...command, rows: [{ email: "jo@example.test", lastName: "Reed" }, { firstName: "Sam" }] },
      { ...base, employees: original },
    );
    expect(changes).toMatchObject({ created: 1, updated: 1 });
    const parsed = parseOrganizationDocument({ ...base, employees: changes.employees });
    expect(parsed.employees[0]).toMatchObject({
      id: original[0]?.id,
      createdAt: original[0]?.createdAt,
      firstName: "Jo",
      lastName: "Reed",
    });
    expect(parsed.employees[1]?.id).toMatch(/^[0-9a-f-]{14}4[0-9a-f-]{21}$/u);
    expect(original[0]?.lastName).toBe("");
  });
  it("never mutates a partial batch when a later row is invalid or duplicated", () => {
    for (const last of [
      { id: "wrong" },
      { firstName: "Jo", email: "jo@example.test" },
      { email: "bad" },
    ]) {
      expect(() =>
        prepareEmployeeImport({ ...command, rows: [...command.rows, last] }, base),
      ).toThrow(SyntaxError);
      expect(base.employees).toEqual([]);
    }
  });
});
