import type {
  CustomEmployeeFieldDefinition,
  CustomEmployeeFieldOption,
  EmployeeTagDefinition,
  OrganizationEmployee,
} from "@org-tools/types";
import { LocalizedError, uiMessage } from "@/i18n/messages";
import { normalizeCustomEmployeeFieldValue } from "@/lib/custom-employee-fields";
import { normalizeEditableEmployeeFields, normalizeEmployeeGender } from "@/lib/employee-data";
import { normalizeEmployeeIdentityPart as normalize } from "@/lib/employee-id";
import { normalizeEmployeeTagDate } from "@/lib/employee-tags";
import { isRecord } from "@/lib/modules/state";
import { employeeImportLabels } from "./source";

export type ImportedEmployee = Omit<OrganizationEmployee, "id" | "createdAt" | "updatedAt">;

function text(value: unknown) {
  if (value == null) return "";
  if (typeof value !== "string" || value.includes("\u0000") || /[\uD800-\uDFFF]/u.test(value))
    throw new LocalizedError(uiMessage("Expected a text value."));
  return value.trim();
}

const date = (value: string) => value.replace(/^(\d{4})-(\d\d)-(\d\d)$/u, "$3.$2.$1");

type Scalar = { valueType: string; options: CustomEmployeeFieldOption[] };
function scalar(field: Scalar, value: unknown) {
  if (typeof value !== "string") return value;
  const trimmed = text(value);
  if (!trimmed) return undefined;
  if (field.valueType === "date") return date(trimmed);
  if (field.valueType === "option")
    return (
      field.options.find((option) => option.id === trimmed)?.id ??
      field.options.find((option) => normalize(option.label) === normalize(trimmed))?.id ??
      trimmed
    );
  return trimmed;
}

function customValue(
  field: Exclude<CustomEmployeeFieldDefinition, { kind: "template" }>,
  value: unknown,
) {
  if (field.kind === "value")
    return field.multiple && Array.isArray(value)
      ? value.map((item) => scalar(field, item))
      : scalar(field, value);
  if (!Array.isArray(value)) return value;
  return value.map((item) => {
    if (!isRecord(item)) throw new SyntaxError();
    const record: Record<string, unknown> = {};
    for (const [key, raw] of Object.entries(item)) {
      const sub =
        field.fields.find((f) => f.id === key) ??
        field.fields.find((f) => normalize(f.name) === normalize(key));
      if (!sub || Object.hasOwn(record, sub.id)) throw new SyntaxError();
      record[sub.id] = scalar(sub, raw);
    }
    return record;
  });
}

function readTags(value: unknown, catalog: Map<string, string>) {
  if (value == null || value === "") return [];
  const entries = Array.isArray(value) ? value : [value];
  const used = new Set<string>();
  return entries.map((item) => {
    const label = isRecord(item) ? item.label : item;
    const tagId = catalog.get(normalize(text(label)));
    if (
      !tagId ||
      used.has(tagId) ||
      (isRecord(item) && Object.keys(item).some((key) => key !== "label" && key !== "date"))
    )
      throw new LocalizedError(uiMessage("Use each existing tag once."));
    used.add(tagId);
    return { tagId, date: isRecord(item) ? normalizeEmployeeTagDate(text(item.date)) : null };
  });
}

function importIdentity(row: Record<string, unknown>) {
  return {
    firstName: text(row.firstName),
    lastName: text(row.lastName),
    email: text(row.email),
    username: text(row.username),
    phone: text(row.phone),
  };
}

const supplied = (value: unknown) =>
  value != null &&
  (typeof value !== "string" || !!value.trim()) &&
  (!Array.isArray(value) || value.length > 0);

export function employeeReader(
  definitions: CustomEmployeeFieldDefinition[],
  tags: EmployeeTagDefinition[],
) {
  const fields = definitions.filter((field) => field.kind !== "template");
  const allowed = new Set([
    ...Object.keys(employeeImportLabels),
    ...fields.map((field) => field.id),
  ]);
  const catalog = new Map(tags.map((tag) => [normalize(tag.label), tag.id]));
  return (row: Record<string, unknown>) => {
    if (Object.keys(row).some((key) => !allowed.has(key))) throw new SyntaxError();
    const identity = importIdentity(row);
    const gender = text(row.gender).toLowerCase();
    const customFieldValues: ImportedEmployee["customFieldValues"] = {};
    const missing = (field: CustomEmployeeFieldDefinition) =>
      new LocalizedError(uiMessage("Missing or invalid field: {field}", { field: field.name }));
    for (const field of fields) {
      if (!supplied(row[field.id])) continue;
      try {
        const normalized = normalizeCustomEmployeeFieldValue(
          field,
          customValue(field, row[field.id]),
        );
        if (normalized !== undefined) customFieldValues[field.id] = normalized;
      } catch {
        throw missing(field);
      }
    }
    const incoming = {
      ...identity,
      gender: gender ? normalizeEmployeeGender(gender) : null,
      birthday: date(text(row.birthday)),
      profileUrl: text(row.profileUrl),
      customFieldValues,
      tags: supplied(row.tags) ? readTags(row.tags, catalog) : [],
    };
    // Resolve matches before inheriting missing values from a previous card.
    function complete(previous?: OrganizationEmployee): ImportedEmployee {
      if (
        previous?.email &&
        incoming.email &&
        normalize(previous.email) !== normalize(incoming.email)
      )
        throw new LocalizedError(uiMessage("Existing email cannot be replaced here."));
      const email = previous?.email || incoming.email;
      if (email && (email.length > 320 || !/^[^@\s]+@[^@\s]+$/u.test(email.normalize("NFKC"))))
        throw new LocalizedError(uiMessage("Invalid email address."));
      if (!previous) {
        const absent = fields.find(
          (field) => field.required && customFieldValues[field.id] === undefined,
        );
        if (absent) throw missing(absent);
      }
      const employee = normalizeEditableEmployeeFields({
        firstName: incoming.firstName || previous?.firstName || "",
        lastName: incoming.lastName || previous?.lastName || "",
        email,
        username: incoming.username || previous?.username || null,
        phone: incoming.phone || previous?.phone || null,
        gender: incoming.gender ?? previous?.gender ?? "unspecified",
        birthday: incoming.birthday || previous?.birthday || null,
        profileUrl: incoming.profileUrl || previous?.profileUrl || null,
        avatarBase64Url: text(row.avatarBase64Url) || previous?.avatarBase64Url || null,
        tags: [],
        customFieldValues: { ...previous?.customFieldValues, ...customFieldValues },
      });
      return { ...employee, tags: incoming.tags.length ? incoming.tags : (previous?.tags ?? []) };
    }
    return { incoming, complete };
  };
}
