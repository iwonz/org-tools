import type {
  EmployeeImportCommand,
  IncomingViewChange,
  OrganizationCommand,
  OutputCommand,
  TargetedCommand,
  UnitMove,
} from "@org-tools/types";
import { isEmployeeId } from "@/lib/employee-id";
import { importKeyLimit, importRowLimit, isMatchGroups } from "@/lib/modules/employees";
import { editCollections, isRecord } from "@/lib/modules/state";
import { isUuid } from "@/lib/uuid";
import { exactRecord } from "@/server/request-security";

function revision(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1)
    throw new SyntaxError();
  return value;
}

function ordinal(v: unknown) {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 0 || v > 2147483647)
    throw new SyntaxError();
  return v;
}

function timestamp(v: unknown): v is string {
  return typeof v === "string" && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;
}

function decodeMove(value: unknown): UnitMove {
  const { viewIndex, unitIndex, viewId, unitId, x, y, updatedAt, viewUpdatedAt } = exactRecord(
    value,
    ["unitIndex", "unitId", "viewIndex", "viewId", "x", "y", "updatedAt", "viewUpdatedAt"],
  );
  if (
    !isUuid(viewId) ||
    !isUuid(unitId) ||
    typeof x !== "number" ||
    !Number.isFinite(x) ||
    typeof y !== "number" ||
    !Number.isFinite(y) ||
    !timestamp(updatedAt) ||
    !timestamp(viewUpdatedAt)
  )
    throw new SyntaxError();
  return {
    viewIndex: ordinal(viewIndex),
    unitIndex: ordinal(unitIndex),
    viewId,
    unitId,
    x,
    y,
    updatedAt,
    viewUpdatedAt,
  };
}

function decodeView(input: unknown): IncomingViewChange {
  if (!input || typeof input !== "object" || !("kind" in input)) throw new SyntaxError();
  const { kind } = input;
  if (
    kind !== "canvas.update" &&
    kind !== "canvas.delete" &&
    kind !== "unit.update" &&
    kind !== "view.settings"
  )
    throw new SyntaxError();
  const fields =
    kind === "view.settings" ? ["settings"] : ["index", kind === "canvas.delete" ? "id" : "row"];
  const data = exactRecord(input, ["kind", "viewId", "viewIndex", "updatedAt", ...fields]);
  const { viewId, updatedAt } = data;
  if (!isUuid(viewId) || !timestamp(updatedAt)) throw new SyntaxError();
  const target = { viewId, updatedAt, viewIndex: ordinal(data.viewIndex) };
  if (kind === "view.settings") return { ...target, kind, settings: data.settings };
  const index = ordinal(data.index);
  if (kind === "canvas.delete") {
    if (!isUuid(data.id)) throw new SyntaxError();
    return { ...target, kind, index, id: data.id };
  }
  const row = data.row;
  if (!row || typeof row !== "object" || Array.isArray(row) || !("id" in row) || !isUuid(row.id))
    throw new SyntaxError();
  return { ...target, kind, index, row: { ...row, id: row.id } };
}

function importRules(value: unknown): EmployeeImportCommand["rules"] {
  if (isRecord(value) && Object.hasOwn(value, "groups")) {
    const { groups, updateExisting } = exactRecord(value, ["groups", "updateExisting"]);
    if (!isMatchGroups(groups) || typeof updateExisting !== "boolean") throw new SyntaxError();
    return { groups, updateExisting };
  }
  const { phone, username, updateExisting } = exactRecord(value, [
    "phone",
    "username",
    "updateExisting",
  ]);
  if (
    typeof phone !== "boolean" ||
    typeof username !== "boolean" ||
    typeof updateExisting !== "boolean"
  )
    throw new SyntaxError();
  return { phone, username, updateExisting };
}

// Only the envelope is decoded here. The graph parser still receives unknown input.
export function parseCommand(
  value: unknown,
):
  | EmployeeImportCommand
  | OrganizationCommand<unknown>
  | OutputCommand
  | TargetedCommand<{ id: string }, IncomingViewChange> {
  if (!value || typeof value !== "object" || Array.isArray(value) || !("type" in value))
    throw new SyntaxError();
  const { type } = value;
  if (type === "employee.import") {
    const { rows, rules, expectedOrganizationRevision, expectedSecurityRevision } = exactRecord(
      value,
      ["type", "rows", "rules", "expectedOrganizationRevision", "expectedSecurityRevision"],
    );
    if (
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length > importRowLimit ||
      !rows.every(isRecord) ||
      rows.some((row) => Object.keys(row).length > importKeyLimit)
    )
      throw new SyntaxError();
    return {
      type,
      rows,
      rules: importRules(rules),
      expectedOrganizationRevision: revision(expectedOrganizationRevision),
      expectedSecurityRevision: revision(expectedSecurityRevision),
    };
  }
  if (type === "image.request" || type === "download.request") {
    exactRecord(value, ["type"]);
    return { type };
  }
  if (
    type === "organization.edit" ||
    type === "organization.move" ||
    type === "organization.view"
  ) {
    const input = exactRecord(value, [
      "type",
      "expectedOrganizationRevision",
      "expectedSecurityRevision",
      type === "organization.edit" ? "edit" : type === "organization.view" ? "change" : "move",
    ]);
    const revisions = {
      expectedOrganizationRevision: revision(input.expectedOrganizationRevision),
      expectedSecurityRevision: revision(input.expectedSecurityRevision),
    };
    if (type === "organization.view")
      return { type, change: decodeView(input.change), ...revisions };
    if (type === "organization.move") return { type, move: decodeMove(input.move), ...revisions };
    const keys = ["collection", "index", "row"];
    if (input.edit && typeof input.edit === "object" && "retainAvatar" in input.edit)
      keys.push("retainAvatar");
    const edit = exactRecord(input.edit, keys);
    const collection = editCollections.find((c) => c === edit.collection);
    const { row, retainAvatar } = edit;
    if (
      !collection ||
      !row ||
      typeof row !== "object" ||
      Array.isArray(row) ||
      !("id" in row) ||
      !isUuid(row.id) ||
      (retainAvatar !== undefined && (retainAvatar !== true || collection !== "employees"))
    )
      throw new SyntaxError();
    return {
      type,
      ...revisions,
      edit: {
        collection,
        index: ordinal(edit.index),
        row: { ...row, id: row.id },
        ...(retainAvatar ? { retainAvatar: true } : {}),
      },
    };
  }
  if (type !== "organization.replace" && type !== "organization.patch") throw new SyntaxError();
  const keys = ["type", "organization", "expectedOrganizationRevision", "expectedSecurityRevision"];
  if ("expectedOrganizationHash" in value) keys.push("expectedOrganizationHash");
  if ("retainedAvatarIds" in value) keys.push("retainedAvatarIds");
  const input = exactRecord(value, keys);
  const retained = input.retainedAvatarIds;
  if (
    retained !== undefined &&
    (!Array.isArray(retained) ||
      !retained.length ||
      !retained.every(isEmployeeId) ||
      new Set(retained).size !== retained.length)
  )
    throw new SyntaxError();
  const hash = input.expectedOrganizationHash;
  if (hash !== undefined && (typeof hash !== "string" || !/^[0-9a-f]{64}$/u.test(hash)))
    throw new SyntaxError();
  if (
    !input.organization ||
    typeof input.organization !== "object" ||
    Array.isArray(input.organization)
  )
    throw new SyntaxError();
  return {
    type,
    ...(retained === undefined ? {} : { retainedAvatarIds: retained }),
    organization: input.organization,
    expectedOrganizationRevision: revision(input.expectedOrganizationRevision),
    expectedSecurityRevision: revision(input.expectedSecurityRevision),
    ...(hash === undefined ? {} : { expectedOrganizationHash: hash }),
  };
}
