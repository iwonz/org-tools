import type {
  AccessAudience,
  AdminCommand,
  OrganizationDocument,
  ResourcePolicyKind,
  StoredResourcePolicy,
} from "@org-tools/types";
import { audienceIsWithin, defaultAudience } from "@org-tools/types/security";
import type { PoolClient } from "pg";
import { parseOrganizationDocument } from "@/lib/org-file";
import { parseAccessAudience } from "@/server/authorized-projection";
import { AuthorizationDeniedError } from "@/server/organization-authorization";

const validateAudienceReferences = async (
  client: PoolClient,
  audience: AccessAudience,
): Promise<void> => {
  if (audience.userIds.length > 0) {
    const accounts = await client.query<{ id: string }>(
      "SELECT id::text FROM accounts WHERE id = ANY($1::uuid[])",
      [audience.userIds],
    );
    if (accounts.rowCount !== new Set(audience.userIds).size) throw new SyntaxError();
  }
};

const findPolicyParent = (
  organization: OrganizationDocument,
  kind: ResourcePolicyKind,
  resourceId: string,
): { kind: ResourcePolicyKind; resourceId: string } | null | undefined => {
  if (kind === "employeeField") {
    const builtIn =
      resourceId.startsWith("builtin:") &&
      [
        "avatarBase64Url",
        "birthday",
        "email",
        "firstName",
        "gender",
        "lastName",
        "phone",
        "profileUrl",
        "tags",
        "username",
      ].includes(resourceId.slice("builtin:".length));
    return builtIn || organization.employeeFieldDefinitions.some((field) => field.id === resourceId)
      ? null
      : undefined;
  }
  if (kind === "tag") {
    return organization.tags.some((tag) => tag.id === resourceId) ? null : undefined;
  }
  if (kind === "view") {
    return organization.views.some((view) => view.id === resourceId) ? null : undefined;
  }
  for (const view of organization.views) {
    const unit = view.structure.units.find((candidate) => candidate.id === resourceId);
    if (kind === "unit" && unit) {
      return unit.parentId ? { kind: "unit", resourceId: unit.parentId } : null;
    }
    if (kind === "staffingSlot") {
      const owner = view.structure.units.find((candidate) =>
        candidate.staffingSlots.some((slot) => slot.id === resourceId),
      );
      if (owner) return { kind: "unit", resourceId: owner.id };
    }
  }
  return undefined;
};

const readPolicyAudience = async (
  client: PoolClient,
  parent: { kind: ResourcePolicyKind; resourceId: string },
): Promise<{ read: AccessAudience; write: AccessAudience }> => {
  const result = await client.query<{ read_audience: unknown; write_audience: unknown }>(
    `SELECT read_audience, write_audience FROM resource_policies
     WHERE resource_kind = $1 AND resource_id = $2`,
    [parent.kind, parent.resourceId],
  );
  const row = result.rows[0];
  return row
    ? {
        read: parseAccessAudience(row.read_audience, parent.kind),
        write: parseAccessAudience(row.write_audience, parent.kind),
      }
    : { read: defaultAudience(parent.kind, true), write: defaultAudience(parent.kind, true) };
};

const validateDescendantPolicies = async (
  client: PoolClient,
  organization: OrganizationDocument,
  parent: StoredResourcePolicy,
): Promise<void> => {
  const result = await client.query<{
    read_audience: unknown;
    resource_id: string;
    resource_kind: ResourcePolicyKind;
    write_audience: unknown;
  }>(
    `SELECT resource_kind, resource_id, read_audience, write_audience
     FROM resource_policies`,
  );
  for (const row of result.rows) {
    if (row.resource_kind === parent.resourceKind && row.resource_id === parent.resourceId)
      continue;
    let ancestor = findPolicyParent(organization, row.resource_kind, row.resource_id);
    const visited = new Set<string>();
    let isDescendant = false;
    while (ancestor) {
      const key = `${ancestor.kind}:${ancestor.resourceId}`;
      if (visited.has(key)) throw new AuthorizationDeniedError();
      visited.add(key);
      if (ancestor.kind === parent.resourceKind && ancestor.resourceId === parent.resourceId) {
        isDescendant = true;
        break;
      }
      ancestor = findPolicyParent(organization, ancestor.kind, ancestor.resourceId);
      if (ancestor === undefined) throw new AuthorizationDeniedError();
    }
    if (!isDescendant) continue;
    if (
      !audienceIsWithin(parseAccessAudience(row.read_audience, row.resource_kind), parent.read) ||
      !audienceIsWithin(parseAccessAudience(row.write_audience, row.resource_kind), parent.write)
    ) {
      throw new AuthorizationDeniedError();
    }
  }
};

export async function updatePolicy(
  client: PoolClient,
  command: Extract<AdminCommand, { type: "policy.update" }>,
) {
  const document = await client.query<{ organization_json: unknown }>(
    "SELECT organization_json FROM organization_documents WHERE singleton = TRUE FOR UPDATE",
  );
  const documentRow = document.rows[0];
  if (!documentRow) throw new Error("organization_missing");
  const organization = parseOrganizationDocument(documentRow.organization_json);
  const parent = findPolicyParent(organization, command.resourceKind, command.resourceId);
  if (parent === undefined) throw new AuthorizationDeniedError();
  const policy: StoredResourcePolicy = {
    hideEmployeesWhenUnread: command.hideEmployeesWhenUnread,
    read: command.read,
    resourceId: command.resourceId,
    resourceKind: command.resourceKind,
    write: command.write,
  };
  if (!audienceIsWithin(policy.write, policy.read)) throw new AuthorizationDeniedError();
  await Promise.all([
    validateAudienceReferences(client, policy.read),
    validateAudienceReferences(client, policy.write),
  ]);
  let ancestor = parent;
  const visited = new Set<string>();
  while (ancestor) {
    const key = `${ancestor.kind}:${ancestor.resourceId}`;
    if (visited.has(key)) throw new AuthorizationDeniedError();
    visited.add(key);
    const parentPolicy = await readPolicyAudience(client, ancestor);
    if (
      !audienceIsWithin(policy.read, parentPolicy.read) ||
      !audienceIsWithin(policy.write, parentPolicy.write)
    ) {
      throw new AuthorizationDeniedError();
    }
    const nextAncestor = findPolicyParent(organization, ancestor.kind, ancestor.resourceId);
    if (nextAncestor === undefined) throw new AuthorizationDeniedError();
    ancestor = nextAncestor;
  }
  await validateDescendantPolicies(client, organization, policy);
  await client.query(
    `INSERT INTO resource_policies
             (resource_kind, resource_id, read_audience, write_audience, hide_employees_when_unread, updated_at)
           VALUES ($1, $2, $3::jsonb, $4::jsonb, $5, clock_timestamp())
           ON CONFLICT (resource_kind, resource_id) DO UPDATE SET
             read_audience = EXCLUDED.read_audience,
             write_audience = EXCLUDED.write_audience,
             hide_employees_when_unread = EXCLUDED.hide_employees_when_unread,
             updated_at = EXCLUDED.updated_at`,
    [
      policy.resourceKind,
      policy.resourceId,
      JSON.stringify(policy.read),
      JSON.stringify(policy.write),
      policy.hideEmployeesWhenUnread,
    ],
  );
}
