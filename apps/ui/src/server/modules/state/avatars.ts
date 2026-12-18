import type { OrganizationDocument } from "@org-tools/types";
import type { PoolClient } from "pg";
import { parseOrganizationDocument } from "@/lib/org-file";

// Select this alongside the document to keep the reader on one PostgreSQL snapshot.
export const avatarColumn =
  "(SELECT json_object_agg(employee_id, data_url) FROM employee_avatars) AS avatars";
type EmployeePhoto = Pick<OrganizationDocument["employees"][number], "id" | "avatarBase64Url">;

export function readStoredDocument(document: unknown, avatars: Record<string, string> | null) {
  if (!avatars) return parseOrganizationDocument(document);
  if (
    !document ||
    typeof document !== "object" ||
    !("employees" in document) ||
    !Array.isArray(document.employees)
  )
    throw new Error("Missing Employee directory");
  let attached = 0;
  const employees = document.employees.map((employee) => {
    const id = employee.id.toLowerCase();
    if (!Object.hasOwn(avatars, id)) return employee;
    attached++;
    return { ...employee, avatarBase64Url: avatars[id] };
  });
  if (attached !== Object.keys(avatars).length) throw new Error("Orphaned Employee avatar");
  return parseOrganizationDocument({ ...document, employees });
}

export function storedDocument(document: OrganizationDocument) {
  return {
    ...document,
    employees: document.employees.map((employee) =>
      employee.avatarBase64Url ? { ...employee, avatarBase64Url: null } : employee,
    ),
  };
}

export async function syncAvatars(
  client: PoolClient,
  previous: readonly EmployeePhoto[],
  next: readonly EmployeePhoto[],
  restoring = false,
) {
  const remaining = new Map<string, string>();
  let previousBytes = 0;
  for (const { id, avatarBase64Url: photo } of previous)
    if (photo) {
      remaining.set(id, photo);
      previousBytes += photo.length;
    }
  const ids: string[] = [];
  const values: string[] = [];
  let bytes = 0;
  for (const { id, avatarBase64Url: photo } of next) {
    if (!photo) continue;
    bytes += photo.length;
    if (remaining.get(id) !== photo) {
      ids.push(id);
      values.push(photo);
    }
    remaining.delete(id);
  }
  // Data URLs are ASCII. Allow a large restored directory to shrink or remain unchanged.
  if (!restoring && bytes > 64 * 1024 * 1024 && bytes > previousBytes) throw new SyntaxError();
  if (remaining.size)
    await client.query("DELETE FROM employee_avatars WHERE employee_id = ANY($1::uuid[])", [
      [...remaining.keys()],
    ]);
  if (ids.length)
    await client.query(
      `INSERT INTO employee_avatars (employee_id,data_url)
    SELECT * FROM unnest($1::uuid[], $2::text[])
    ON CONFLICT (employee_id) DO UPDATE SET data_url=EXCLUDED.data_url`,
      [ids, values],
    );
}
