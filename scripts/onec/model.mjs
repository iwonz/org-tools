export const profiles = {
  zup: "InformationRegister_EmploymentHistory",
  erp: "InformationRegister_PersonnelHistory",
  accounting: "InformationRegister_StaffHistory",
};
export const actions = [
  "hire",
  "terminate",
  "transfer",
  "promote",
  "lead",
  "additional",
  "rehire",
  "rename",
  "cancel",
  "reset",
];
export const faults = ["healthy", "unavailable", "truncated", "changed", "empty", "partial"];
const key = (kind, n) => `0000000${kind}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = key(1, 1);
const unit = (i) => key(2, i);
const person = (i) => key(3, i);
const job = (i) => key(4, i);

function employee(i) {
  return { Ref_Key: job(i), Person_Key: person(i), Organization_Key: org, Code: String(i) };
}
function individual(i) {
  return {
    Ref_Key: person(i),
    FirstName: "Avery",
    LastName: `Stone ${i}`,
    Email: `avery${i}@example.test`,
    Phone: `+1 202 555 01${String(i % 100).padStart(2, "0")}`,
    Level: `L${1 + (i % 5)}`,
  };
}
function start(i, date, employeeId = i) {
  return {
    Employee_Key: job(employeeId),
    Period: date,
    Event: "hire",
    Department_Key: unit(2 + (i % 2)),
    Position: "Analyst",
    Leader: false,
  };
}

export function directory(profile, size = 12) {
  if (!Object.hasOwn(profiles, profile) || !Number.isSafeInteger(size) || size < 1 || size > 20000)
    throw new RangeError();
  const people = [],
    employees = [],
    history = [];
  for (let i = 1; i <= size; i++) {
    people.push(individual(i));
    employees.push(employee(i));
    history.push(start(i, "2020-01-01T00:00:00"));
  }
  return { fault: "healthy", people, employees, history, profile, undo: [] };
}
export function sets(d) {
  return {
    Catalog_Organizations: [{ Ref_Key: org, Description: "Example Studio" }],
    Catalog_Departments: ["Studio", "Design", "Operations"].map((Description, i) => ({
      Ref_Key: unit(i + 1),
      Description,
      Parent_Key: i ? unit(1) : "00000000-0000-0000-0000-000000000000",
      Organization_Key: org,
    })),
    Catalog_Individuals: d.people,
    Catalog_Employees: d.employees,
    [profiles[d.profile]]: d.history,
  };
}
export function apply(d, { action, index, date, size, fault }) {
  if (action === "reset") return directory(d.profile, Number(size));
  if (action === "fault" && faults.includes(fault)) {
    d.fault = fault;
    return d;
  }
  if (action === "cancel" && d.undo.length) {
    d.undo.pop()();
    return d;
  }
  const id = Number(index);
  if (!Number.isSafeInteger(id) || id < 1 || id > d.employees.length || !actions.includes(action))
    throw new RangeError();
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || new Date(date).toISOString().slice(0, 10) !== date)
    throw new RangeError();
  const at = `${date}T00:00:00`;
  const current = d.employees[id - 1];
  const personIndex = Number(current.Person_Key.slice(-12)) - 1;
  const before = d.people[personIndex];
  const previous = d.history.findLast((row) => row.Employee_Key === current.Ref_Key);
  const counts = [d.people.length, d.employees.length, d.history.length];
  if (action === "hire" || action === "rehire" || action === "additional") {
    if (
      counts[1] >= 20000 ||
      (action === "rehire" && (previous.Event !== "terminate" || at < previous.Period))
    )
      throw new RangeError();
    const i = counts[1] + 1;
    const added = employee(i);
    if (action === "hire") {
      d.people.push(individual(counts[0] + 1));
      added.Person_Key = d.people.at(-1).Ref_Key;
    } else added.Person_Key = current.Person_Key;
    d.employees.push(added);
    d.history.push(start(i, at));
  } else if (action === "rename") {
    d.people[personIndex] = { ...before, LastName: `${before.LastName} Gray` };
  } else {
    if (at < previous.Period || previous.Event === "terminate" || d.history.length >= 40000)
      throw new RangeError();
    const row = { ...previous, Period: at, Event: action };
    if (action === "transfer") {
      row.Department_Key = previous.Department_Key === unit(2) ? unit(3) : unit(2);
      row.Leader = false;
    } else if (action === "promote") row.Position = "Senior analyst";
    else if (action === "lead") row.Leader = !previous.Leader;
    else if (action !== "terminate") throw new RangeError();
    d.history.push(row);
  }
  d.undo.push(() => {
    [d.people.length, d.employees.length, d.history.length] = counts;
    d.people[personIndex] = before;
  });
  return d;
}
export function metadata(d) {
  const entries = Object.entries(sets(d)).filter(
    ([name]) => d.fault !== "changed" || name !== "Catalog_Employees",
  );
  const types = entries.map(([name, rows]) => {
    const props = Object.entries(rows[0]).map(([prop, value]) => {
      const type = prop.endsWith("_Key")
        ? "Guid"
        : prop === "Period"
          ? "DateTime"
          : typeof value === "boolean"
            ? "Boolean"
            : "String";
      return `<Property Name="${prop}" Type="Edm.${type}"/>`;
    });
    const keys = name.startsWith("Catalog_") ? ["Ref_Key"] : ["Employee_Key", "Period"];
    return `<EntityType Name="${name}"><Key>${keys.map((k) => `<PropertyRef Name="${k}"/>`).join("")}</Key>${props.join("")}</EntityType>`;
  });
  return `<?xml version="1.0" encoding="utf-8"?><edmx:Edmx xmlns:edmx="http://schemas.microsoft.com/ado/2007/06/edmx" Version="1.0"><edmx:DataServices><Schema Namespace="StandardODATA" xmlns="http://schemas.microsoft.com/ado/2009/11/edm">${types.join("")}<EntityContainer Name="StandardODATA">${entries.map(([name]) => `<EntitySet Name="${name}" EntityType="StandardODATA.${name}"/>`).join("")}</EntityContainer></Schema></edmx:DataServices></edmx:Edmx>`;
}
