import type { Capability, Settings } from "@/lib/modules/integrations";
import names from "./identifiers.json";
import type { Reader, RecordRow, Schema } from "./odata";

type Projection = { entity: string; fields: Map<string, string> };
type Profile = Settings["profile"];
const registers = {
  zup: "EmploymentHistory",
  erp: "PersonnelHistory",
  accounting: "StaffHistory",
} as const;
const alias = (name: string) =>
  Object.hasOwn(names, name) ? names[name as keyof typeof names] : "";
function project(
  schema: Schema,
  candidates: string[],
  required: string[],
  optional: string[],
): Projection | null {
  for (const entity of candidates) {
    const props = schema.get(entity);
    if (!props) continue;
    const fields = new Map<string, string>();
    for (const key of [...required, ...optional]) {
      const field = [
        key,
        alias(key),
        key === "Event" ? names.Action : "",
        key === "Organization_Key" ? names.Main_Key : "",
      ].find((v) => v && props.has(v));
      if (field) fields.set(key, field);
    }
    if (required.every((k) => fields.has(k))) return { entity, fields };
  }
  return null;
}
export function layout(schema: Schema, profile: Profile) {
  const catalog = (name: string, required: string[], optional: string[] = []) =>
    project(
      schema,
      [
        "Catalog_" + name,
        "Catalog_" + alias(name),
        ...(name === "Departments" ? ["Catalog_" + names.Units] : []),
      ],
      ["Ref_Key", ...required],
      [...optional, "DeletionMark", "IsFolder"],
    );
  const employees = catalog("Employees", ["Person_Key"], ["Organization_Key", "Code"]);
  const persons = catalog(
    "Individuals",
    [],
    ["FirstName", "LastName", "MiddleName", "Email", "Phone", "Level", "Birthday", "Description"],
  );
  const organizations = catalog("Organizations", ["Description"]);
  const units = catalog("Departments", ["Description"], ["Parent_Key", "Organization_Key"]);
  const positions = catalog("Positions", ["Description"]);
  const supported = profile === "auto" ? Object.values(registers) : [registers[profile]];
  const keys = [...new Set([...supported, ...supported.map(alias), names.EmploymentHistory])].map(
    (k) => "InformationRegister_" + k,
  );
  const available = keys.filter((k) => schema.has(k));
  const history =
    available.length === 1
      ? project(
          schema,
          available,
          ["Employee_Key", "Period", "Event"],
          ["Department_Key", "Position", "Position_Key", "Leader", "Active"],
        )
      : null;
  const capability: Capability =
    !employees ||
    !persons ||
    !(
      (persons.fields.has("FirstName") && persons.fields.has("LastName")) ||
      persons.fields.has("Description")
    )
      ? "unsupported"
      : history
        ? "history"
        : "directory";
  return { employees, persons, organizations, units, positions, history, capability };
}
const zero = "00000000-0000-0000-0000-000000000000";
function text(value: unknown) {
  if (value == null) return "";
  if (typeof value !== "string" || value.length > 1024 || value.includes("\u0000"))
    throw new SyntaxError();
  return value.trim();
}
function ref(value: unknown, optional = false) {
  const id = text(value).toLowerCase();
  if (optional && (!id || id === zero)) return "";
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/u.test(id) || id === zero)
    throw new SyntaxError();
  return id;
}
type Transport = Pick<Reader, "metadata" | "rows">;
async function read(reader: Transport, table: Projection | null, limit = 20000) {
  if (!table) return [];
  const rows = await reader.rows(table.entity, Array.from(table.fields.values()), limit);
  return rows
    .map(
      (row) =>
        Object.fromEntries(Array.from(table.fields, ([key, col]) => [key, row[col]])) as RecordRow,
    )
    .filter((r) => r.IsFolder !== true && r.DeletionMark !== true && r.Active !== false);
}
async function index(reader: Transport, table: Projection | null) {
  const map = new Map<string, RecordRow>();
  for (const row of await read(reader, table)) {
    const key = ref(row.Ref_Key);
    if (map.has(key)) throw new SyntaxError();
    map.set(key, row);
  }
  return map;
}
export type Job = {
  id: string;
  org: string;
  department: string;
  position: string;
  leader: boolean;
};
export type Person = {
  key: string;
  values: Record<string, string>;
  jobs: Job[];
  ended: boolean;
  employments: string[];
};
export type Department = { id: string; name: string; parent: string; org: string };
export type Snapshot = {
  people: Person[];
  units: Department[];
  capability: Capability;
  keys: string[];
  organizations: { id: string; name: string }[];
  leadership?: boolean;
  structure: boolean;
};
function events(rows: RecordRow[], today: string, employees: Map<string, RecordRow>) {
  const latest = new Map<string, { row: RecordRow; ended: boolean }>();
  const seen = new Set<string>();
  const known = new Set<string>();
  for (const row of rows) {
    const id = ref(row.Employee_Key);
    const period = text(row.Period);
    if (
      !employees.has(id) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z?$/u.test(period) ||
      new Date(period.slice(0, 19) + "Z").toISOString().slice(0, 19) !== period.slice(0, 19)
    )
      throw new SyntaxError();
    known.add(id);
    const day = period.slice(0, 10);
    if (day > today) continue;
    const ended = ["terminate", names.terminate].includes(text(row.Event));
    if (
      !ended &&
      ![
        "hire",
        "lead",
        "transfer",
        "promote",
        names.hire,
        names.start,
        names.transfer,
        names.move,
      ].includes(text(row.Event))
    )
      throw new SyntaxError();
    if (ended && day === today) continue;
    const stamp = id + period.slice(0, 19);
    if (seen.has(stamp)) throw new SyntaxError();
    seen.add(stamp);
    if (period > text(latest.get(id)?.row.Period)) latest.set(id, { row, ended });
  }
  if (employees.size !== known.size) throw new SyntaxError();
  return latest;
}
export async function snapshot(
  reader: Transport,
  profile: Profile,
  today = new Date().toISOString().slice(0, 10),
): Promise<Snapshot> {
  const l = layout(await reader.metadata(), profile);
  if (l.capability === "unsupported") throw new SyntaxError();
  const employees = await index(reader, l.employees);
  const persons = await index(reader, l.persons);
  if (!employees.size || !persons.size) throw new SyntaxError();
  const orgs = await index(reader, l.organizations);
  const departments = await index(reader, l.history ? l.units : null);
  const positions = await index(reader, l.history?.fields.has("Position_Key") ? l.positions : null);
  const latest = events(await read(reader, l.history, 40000), today, employees);
  const people = new Map<string, Person>();
  const keys = Array.from(l.persons?.fields.keys() ?? []).filter(
    (k) => !["Ref_Key", "DeletionMark", "IsFolder"].includes(k),
  );
  for (const [id, employee] of [...employees].sort(([a], [b]) => a.localeCompare(b))) {
    const key = ref(employee.Person_Key);
    const person = persons.get(key);
    if (!person) throw new SyntaxError();
    const state = latest.get(id);
    if (l.history && !state) continue;
    let record = people.get(key);
    if (!record) {
      const values = Object.fromEntries(keys.map((k) => [k, text(person[k])]));
      if (values.Birthday) values.Birthday = values.Birthday.slice(0, 10);
      record = { key, values, jobs: [], ended: true, employments: [] };
      people.set(key, record);
    }
    record.employments.push(id);
    if (state?.ended) continue;
    const org = ref(employee.Organization_Key, true);
    const department = ref(state?.row.Department_Key, true);
    const positionKey = ref(state?.row.Position_Key, true);
    if (
      (org && l.organizations && !orgs.has(org)) ||
      (department && l.units && !departments.has(department)) ||
      (positionKey && l.positions && !positions.has(positionKey))
    )
      throw new SyntaxError();
    const position = text(state?.row.Position ?? positions.get(positionKey)?.Description);
    record.ended = false;
    if (l.history?.fields.has("Leader") && typeof state?.row.Leader !== "boolean")
      throw new SyntaxError();
    record.jobs.push({ id, org, department, position, leader: state?.row.Leader === true });
    if (record.jobs.length === 1) {
      Object.assign(record.values, {
        Code: text(employee.Code),
        Organization: text(orgs.get(org)?.Description),
        Department: text(departments.get(department)?.Description),
        Position: position,
      });
    } else {
      for (const k of ["Code", "Organization", "Department", "Position"]) delete record.values[k];
    }
  }
  const units = Array.from(departments, ([id, r]) => ({
    id,
    name: text(r.Description),
    parent: ref(r.Parent_Key, true),
    org: ref(r.Organization_Key, true),
  }));
  const organizations = Array.from(orgs, ([id, r]) => ({ id, name: text(r.Description) }));
  const compare = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
  if (l.employees?.fields.has("Code")) keys.push("Code");
  if (l.organizations && l.employees?.fields.has("Organization_Key")) keys.push("Organization");
  if (l.units && l.history?.fields.has("Department_Key")) keys.push("Department");
  if (l.history?.fields.has("Position") || (l.positions && l.history?.fields.has("Position_Key")))
    keys.push("Position");
  return {
    people: [...people.values()].sort((a, b) => a.key.localeCompare(b.key)),
    units: units.sort(compare),
    organizations: organizations.sort(compare),
    keys,
    capability: l.capability,
    leadership: !!l.history?.fields.has("Leader"),
    structure: !!(l.units?.fields.has("Parent_Key") && l.history?.fields.has("Department_Key")),
  };
}
