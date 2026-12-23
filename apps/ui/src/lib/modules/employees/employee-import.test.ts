import type { CustomEmployeeFieldDefinition } from "@org-tools/types";
import { describe, expect, it } from "vitest";
import {
  mapEmployeeRows,
  parseEmployeeSource,
  reviewEmployees,
  suggestEmployeeFields,
} from "./index";

const directory = { employees: [], tags: [], employeeFieldDefinitions: [] };
const defaults = { phone: false, username: false, updateExisting: false };
const first = {
  id: "a",
  gender: "unspecified" as const,
  birthday: null,
  profileUrl: null,
  avatarBase64Url: null,
  tags: [],
  customFieldValues: {},
  createdAt: "",
  updatedAt: "",
  firstName: "Jo",
  lastName: "Reed",
  email: "jo@example.test",
  phone: "+1 555-0101",
  username: "jo",
};
const field = {
  id: "level",
  key: "level",
  kind: "value",
  name: "Level",
  required: true,
  valueType: "number",
  multiple: false,
  allowCustomOptions: false,
  options: [],
} as const;

describe("employee import", () => {
  it("maps a union of own keys, resolves known fields once and ignores unknown data", () => {
    const source = parseEmployeeSource(
      '[{"first_name":"Jo","id":"ignored","firstName":"ignored"},{"mail":"jo@example.test","level":0,"__proto__":"data"}]',
    );
    const mapping = suggestEmployeeFields(source.keys, [{ ...field, options: [] }]);
    expect(source.keys).toEqual(["first_name", "id", "firstName", "mail", "level", "__proto__"]);
    mapping.set("mail", "email");
    expect(mapEmployeeRows(source, mapping)).toEqual([
      { firstName: "Jo" },
      { email: "jo@example.test", level: 0 },
    ]);
    mapping.set("firstName", "firstName");
    expect(() => mapEmployeeRows(source, mapping)).toThrow();
  });

  it.each(["", "{}", "[]", "[null]", "[{},[]]", "[{}]", "[42]", "[", '{"employees":[]}'])(
    "rejects %s",
    (value) => {
      expect(() => parseEmployeeSource(value)).toThrow();
    },
  );
  it("enforces local input bounds", () => {
    expect(() => parseEmployeeSource(" ".repeat(10 * 1024 * 1024 + 1))).toThrow(/MiB/);
    expect(() => parseEmployeeSource(JSON.stringify(Array(20001).fill(first)))).toThrow(/20,000/);
    expect(() =>
      parseEmployeeSource(
        JSON.stringify([Object.fromEntries(Array.from({ length: 101 }, (_, i) => [i, i]))]),
      ),
    ).toThrow(/100 keys/);
  });
  it("indexes only valid candidates and reports earlier eligible rows and existing records", () => {
    const rows = reviewEmployees(
      [
        { firstName: "Different", email: " JO＠example.test " },
        { firstName: "Lee", email: "lee@example.test", birthday: "31.02.2000" },
        { firstName: "Lee", email: "lee@example.test" },
        { firstName: "LEE", email: "LEE@example.test" },
        { firstName: "Sam  A.", phone: "15550101" },
        { firstName: " sam a. " },
      ],
      { ...directory, employees: [first] },
      defaults,
    );
    expect(rows).toMatchObject([
      { status: "duplicate", sourceRow: 0, criterion: "email" },
      { status: "invalid" },
      { status: "create" },
      { status: "duplicate", sourceRow: 3, criterion: "email" },
      { status: "create" },
      { status: "duplicate", sourceRow: 5, criterion: "identity" },
    ]);
  });
  it("optionally checks phone digits and normalized usernames without matching blanks", () => {
    const rows = [
      { email: first.email, username: first.username, phone: first.phone },
      { firstName: "Sam", phone: "1 (555) 0101" },
      { firstName: "Jay", username: " JO " },
      { firstName: "Li" },
    ];
    expect(reviewEmployees(rows, directory, defaults).every((row) => row.status === "create")).toBe(
      true,
    );
    expect(
      reviewEmployees(rows, directory, { ...defaults, phone: true, username: true }),
    ).toMatchObject([
      { status: "create" },
      { criterion: "phone" },
      { criterion: "username" },
      { status: "create" },
    ]);
  });
  it("supports typed values and existing catalogs and rejects schema changes", () => {
    const definitions: CustomEmployeeFieldDefinition[] = [
      { ...field, options: [] },
      {
        ...field,
        id: "isRemote",
        key: "isRemote",
        name: "Remote",
        valueType: "boolean",
        options: [],
      },
      {
        ...field,
        id: "zones",
        key: "zones",
        name: "Zones",
        valueType: "option",
        multiple: true,
        options: [{ id: "one", label: "North" }],
      },
      {
        kind: "composite",
        id: "dates",
        key: "dates",
        name: "Dates",
        primaryFieldId: "day",
        required: true,
        fields: [{ id: "day", name: "Day", valueType: "date", required: true, options: [] }],
      },
      {
        kind: "template",
        id: "computed",
        key: "computed",
        name: "Computed",
        hash: "none",
        template: "",
      },
    ];
    const input = {
      email: first.email,
      level: 0,
      isRemote: false,
      zones: ["north"],
      dates: [{ Day: "2020-02-29" }],
      birthday: "1988-03-11",
      tags: [{ label: "Team", date: "2025-08-01" }],
    };
    const rows = reviewEmployees(
      [
        { ...input, level: null },
        { ...input, zones: ["East"] },
        { ...input, computed: "value" },
        { ...input, tags: ["Other"] },
        input,
      ],
      {
        ...directory,
        employeeFieldDefinitions: definitions,
        tags: [{ label: "Team", id: "t", color: null }],
      },
      defaults,
    );
    expect(rows.slice(0, 4).every((row) => row.status === "invalid")).toBe(true);
    expect(rows[4]).toMatchObject({
      status: "create",
      employee: {
        birthday: "11.03.1988",
        gender: "unspecified",
        customFieldValues: {
          level: 0,
          isRemote: false,
          zones: ["one"],
          dates: [{ day: "29.02.2020" }],
        },
        tags: [{ tagId: "t", date: "2025-08-01" }],
      },
    });
  });
  it("previews exact changes without clearing omitted fields or accepting a second update", () => {
    const rows = reviewEmployees(
      [
        { email: first.email, phone: "", firstName: null },
        { email: first.email, phone: "+1 555-0102", lastName: "Moss", level: 3 },
        { email: first.email, firstName: "Bob" },
      ],
      { ...directory, employees: [first], employeeFieldDefinitions: [{ ...field, options: [] }] },
      { ...defaults, updateExisting: true },
    );
    expect(rows).toMatchObject([
      { status: "invalid", issue: { key: "No changes to apply." } },
      {
        status: "update",
        previous: first,
        employee: { firstName: "Jo", username: "jo", customFieldValues: { level: 3 } },
        changes: [
          { field: "lastName", before: "Reed", after: "Moss" },
          { field: "phone", before: first.phone, after: "+1 555-0102" },
          { field: "level", after: 3 },
        ],
      },
      { status: "duplicate", sourceRow: 2 },
    ]);
  });
  it("rejects ambiguous matches, conflicting identities and email replacement", () => {
    const second = { ...first, id: "b", username: "other", email: "other@example.test" };
    const rows = reviewEmployees(
      [
        { email: first.email, username: "other" },
        { phone: first.phone, firstName: "Changed" },
        { username: "jo", email: "new@example.test" },
      ],
      { ...directory, employees: [first, second] },
      { updateExisting: true, phone: true, username: true },
    );
    expect(rows.every((row) => row.status === "invalid")).toBe(true);
  });
  it("rejects bad identity, non-text input, remote avatars, unsafe links and unknown fields", () => {
    const rows = reviewEmployees(
      [
        {},
        { firstName: 1 },
        { email: "bad" },
        { firstName: "Jo", id: "foreign" },
        { firstName: "Jo", gender: "unknown" },
        { firstName: "Jo", avatarBase64Url: "https://example.test/photo" },
        { firstName: "Jo", profileUrl: "file:///sample" },
      ],
      directory,
      defaults,
    );
    expect(rows.every((row) => row.status === "invalid")).toBe(true);
  });
});
