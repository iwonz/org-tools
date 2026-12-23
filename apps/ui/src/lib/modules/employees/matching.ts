import type { CustomEmployeeFieldDefinition, EmployeeImportCommand } from "@org-tools/types";
import {
  createEmployeeIdentityKey,
  normalizeEmployeeIdentityPart as normalize,
} from "@/lib/employee-id";
import type { ImportedEmployee } from "./fields";
import { employeeImportLabels } from "./source";

type Rules = EmployeeImportCommand["rules"];
type Card = Omit<ImportedEmployee, "avatarBase64Url" | "gender"> & {
  gender: ImportedEmployee["gender"] | null;
};
export type MatchKey = { key: string; criterion: string[] };
export const maxMatchGroups = 8;
export const maxMatchFields = 8;

export function isMatchGroups(groups: unknown): groups is string[][] {
  return (
    Array.isArray(groups) &&
    groups.length > 0 &&
    groups.length <= maxMatchGroups &&
    groups.every(
      (group) =>
        Array.isArray(group) &&
        group.length > 0 &&
        group.length <= maxMatchFields &&
        group.every(
          (field) => typeof field === "string" && field.length > 0 && field.length <= 128,
        ) &&
        new Set(group).size === group.length,
    )
  );
}

export function matchFields(definitions: CustomEmployeeFieldDefinition[]) {
  return new Set([
    ...Object.keys(employeeImportLabels).filter((id) => id !== "avatarBase64Url"),
    ...definitions.filter((field) => field.kind !== "template").map((field) => field.id),
  ]);
}

// Only compare validated domain values. Compare lists by content and records by subfield ID.
function comparable(value: unknown): unknown {
  if (typeof value === "string") return normalize(value) || null;
  if (Array.isArray(value))
    return value.length ? value.map((item) => JSON.stringify(comparable(item))).sort() : null;
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .map((key) => [key, comparable((value as Record<string, unknown>)[key])]);
  }
  return value ?? null;
}

function fieldValue(card: Card, field: string) {
  if (field === "phone") return card.phone?.normalize("NFKC").replace(/\D/gu, "") || null;
  const value = Object.hasOwn(employeeImportLabels, field)
    ? card[field as keyof Card]
    : card.customFieldValues[field];
  return comparable(value);
}

export function emailKey(email: string) {
  return `email:${normalize(email)}`;
}

export function constraints(card: Card): MatchKey[] {
  const keys: MatchKey[] = [];
  if (card.email) keys.push({ key: emailKey(card.email), criterion: ["email"] });
  keys.push({ key: `identity:${createEmployeeIdentityKey(card)}`, criterion: ["identity"] });
  return keys;
}

export function matcher(rules: Rules, definitions: CustomEmployeeFieldDefinition[]) {
  if (!("groups" in rules)) {
    return (card: Card) => {
      const keys = constraints(card);
      if (!card.firstName && !card.lastName && !card.email) keys.pop();
      for (const field of ["username", "phone"] as const) {
        if (!rules[field]) continue;
        const value = fieldValue(card, field);
        if (value !== null) keys.push({ key: `${field}:${value}`, criterion: [field] });
      }
      return keys;
    };
  }
  const allowed = matchFields(definitions);
  const groups = rules.groups;
  if (!isMatchGroups(groups) || groups.some((group) => group.some((field) => !allowed.has(field))))
    throw new SyntaxError();
  const fields = new Set(groups.flat());
  return (card: Card) => {
    const values = new Map<string, unknown>();
    for (const field of fields) values.set(field, fieldValue(card, field));
    const keys: MatchKey[] = [];
    for (const [i, criterion] of groups.entries()) {
      const tuple = criterion.map((field) => values.get(field));
      if (!tuple.includes(null))
        keys.push({ key: `group-${i}:${JSON.stringify(tuple)}`, criterion });
    }
    return keys;
  };
}
