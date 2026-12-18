import type {
  AdminAccount,
  AdminData,
  AdminPolicy,
  AdminResource,
  AdminRole,
} from "@org-tools/types";
import type { Pool } from "pg";
import { readEnrollment } from "@/server/enrollment-admin";
import { OrganizationRepository } from "@/server/organization-repository";

export async function readAdministration(pool: Pool): Promise<AdminData> {
  const snapshot = await new OrganizationRepository(pool).read();
  const [accounts, roles, policies, employees] = await Promise.all([
    pool.query<AdminAccount>(
      `SELECT a.id::text, a.email, a.employee_id::text, a.role_id::text, a.must_change_password,
                a.password_hash IS NOT NULL AS "hasPassword", a.status, a.created_at, a.updated_at,
                COALESCE((SELECT jsonb_agg(jsonb_build_object('permission', permission, 'scope', scope)
                                           ORDER BY permission, scope)
                          FROM account_grants WHERE account_id = a.id), '[]'::jsonb) AS direct_grants
         FROM accounts a ORDER BY lower(a.email), a.id`,
    ),
    pool.query<AdminRole>(
      `SELECT r.id::text, r.name, r.system_key,
                COALESCE((SELECT jsonb_agg(jsonb_build_object('permission', permission, 'scope', scope)
                                           ORDER BY permission, scope)
                          FROM role_grants WHERE role_id = r.id), '[]'::jsonb) AS grants,
                (SELECT count(*)::int FROM accounts WHERE role_id = r.id) AS account_count
         FROM roles r ORDER BY system_key IS NULL, lower(name), id`,
    ),
    pool.query<AdminPolicy>(
      `SELECT resource_kind, resource_id, read_audience, write_audience,
                hide_employees_when_unread, updated_at
         FROM resource_policies ORDER BY resource_kind, resource_id`,
    ),
    pool.query<Pick<AdminData["employees"][number], "id" | "normalized_email">>(
      `SELECT employee_id::text AS id, normalized_email
         FROM employee_identities ORDER BY normalized_email NULLS LAST, employee_id`,
    ),
  ]);
  const employeesById = new Map(
    snapshot.organization.employees.map((employee) => [employee.id, employee]),
  );
  return {
    accounts: accounts.rows,
    enrollment: await readEnrollment(pool),
    employees: employees.rows.map((identity) => {
      const employee = employeesById.get(identity.id);
      return {
        ...identity,
        label: employee
          ? `${employee.firstName} ${employee.lastName}`.trim() || identity.id
          : identity.id,
      };
    }),
    policies: policies.rows,
    resources: [
      ...[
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
      ].map<AdminResource>((field) => ({
        defaultAudience: "authenticated",
        id: `builtin:${field}`,
        kind: "employeeField",
        label: field,
      })),
      ...snapshot.organization.employeeFieldDefinitions.map<AdminResource>((field) => ({
        defaultAudience: "closed",
        id: field.id,
        kind: "employeeField",
        label: field.name,
      })),
      ...snapshot.organization.tags.map<AdminResource>((tag) => ({
        defaultAudience: "authenticated",
        id: tag.id,
        kind: "tag",
        label: tag.label,
      })),
      ...snapshot.organization.views.flatMap<AdminResource>((view) => [
        {
          defaultAudience: view.kind === "system" ? "authenticated" : "closed",
          id: view.id,
          kind: "view",
          label: view.kind === "system" ? "System View" : view.name,
        },
        ...view.structure.units.flatMap<AdminResource>((unit) => [
          {
            defaultAudience: "authenticated",
            id: unit.id,
            kind: "unit",
            label: unit.name,
            parentId: unit.parentId,
            viewId: view.id,
          },
          ...unit.staffingSlots.map<AdminResource>((slot) => ({
            defaultAudience: "authenticated",
            id: slot.id,
            kind: "staffingSlot",
            label: slot.name ?? "",
            parentId: unit.id,
            viewId: view.id,
          })),
        ]),
      ]),
    ],
    roles: roles.rows,
  };
}
