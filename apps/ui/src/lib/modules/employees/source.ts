import type { CustomEmployeeFieldDefinition } from "@org-tools/types";
import { LocalizedError, type UiTextKey, uiMessage } from "@/i18n/messages";

export const importByteLimit = 10 * 1024 * 1024;
export const importRowLimit = 20000;
export const importKeyLimit = 100;

export const employeeImportLabels = {
  firstName: "First name",
  lastName: "Last name",
  email: "Email",
  username: "Username",
  phone: "Phone",
  birthday: "Birthday",
  gender: "Gender",
  profileUrl: "Profile URL",
  avatarBase64Url: "Avatar",
  tags: "Tags",
} as const satisfies Record<string, UiTextKey>;

type Row = Record<string, unknown>;
export type ImportSource = { rows: Row[]; keys: string[]; examples: Map<string, unknown> };

export function parseEmployeeSource(text: string): ImportSource {
  if (new TextEncoder().encode(text).byteLength > importByteLimit)
    throw new LocalizedError(uiMessage("JSON exceeds 10 MiB."));
  let rows: unknown;
  try {
    rows = JSON.parse(text.trim());
  } catch {
    throw new LocalizedError(uiMessage("Enter a nonempty JSON array of objects."));
  }
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    !rows.every((row): row is Row => !!row && typeof row === "object" && !Array.isArray(row))
  )
    throw new LocalizedError(uiMessage("Enter a nonempty JSON array of objects."));
  if (rows.length > importRowLimit)
    throw new LocalizedError(uiMessage("Use at most 20,000 rows and 100 keys."));
  const examples = new Map<string, unknown>();
  for (const row of rows) {
    for (const [key, value] of Object.entries(row)) {
      if (examples.get(key) == null || examples.get(key) === "") examples.set(key, value);
      if (examples.size > importKeyLimit)
        throw new LocalizedError(uiMessage("Use at most 20,000 rows and 100 keys."));
    }
  }
  if (!examples.size) throw new LocalizedError(uiMessage("No employee fields found."));
  return { rows, keys: [...examples.keys()], examples };
}

const token = (key: string) => key.normalize("NFKC").toLowerCase().replace(/[ _-]/gu, "");

export function suggestEmployeeFields(
  keys: string[],
  definitions: CustomEmployeeFieldDefinition[],
) {
  const editable = definitions.filter((field) => field.kind !== "template");
  const targets = new Map(Object.keys(employeeImportLabels).map((key) => [token(key), key]));
  const aliases = new Map<string, string | null>();
  for (const field of editable) {
    const name = token(field.name);
    if (!targets.has(token(field.key))) targets.set(token(field.key), field.id);
    aliases.set(name, aliases.has(name) ? null : field.id);
  }
  const mapping = new Map<string, string>();
  const used = new Set<string>();
  // Prefer stable keys over display names, regardless of source order.
  for (const lookup of [targets, aliases]) {
    for (const key of keys) {
      const target = lookup.get(token(key));
      if (
        target &&
        !mapping.has(key) &&
        !used.has(target) &&
        (lookup === targets || !targets.has(token(key)))
      ) {
        mapping.set(key, target);
        used.add(target);
      }
    }
  }
  return mapping;
}

export function mapEmployeeRows(source: ImportSource, mapping: ReadonlyMap<string, string>) {
  if (new Set(mapping.values()).size !== mapping.size) throw new SyntaxError();
  return source.rows.map((row) => {
    const result: Row = {};
    for (const [key, target] of mapping) {
      if (Object.hasOwn(row, key)) result[target] = row[key];
    }
    return result;
  });
}
