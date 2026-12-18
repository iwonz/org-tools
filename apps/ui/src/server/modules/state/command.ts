import type { OrganizationCommand, OutputCommand } from "@org-tools/types";
import { isEmployeeId } from "@/lib/employee-id";
import { exactRecord } from "@/server/request-security";

function revision(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1)
    throw new SyntaxError();
  return value;
}

// Only the envelope is decoded here. The graph parser still receives unknown input.
export function parseCommand(value: unknown): OrganizationCommand<unknown> | OutputCommand {
  if (!value || typeof value !== "object" || Array.isArray(value) || !("type" in value))
    throw new SyntaxError();
  const { type } = value;
  if (type === "image.request" || type === "download.request") {
    exactRecord(value, ["type"]);
    return { type };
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
