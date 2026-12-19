import type { OrganizationDocument } from "@org-tools/types";
import type { PoolClient } from "pg";
import { normalizeAccountEmail } from "@/server/auth-crypto";

export { avatarColumn, readStoredDocument, storedDocument, syncAvatars } from "./avatars";
export { parseCommand } from "./command";
export { stateEvents } from "./events";
export { moveUnit, persistDocument } from "./targeted";

type Identity = Pick<OrganizationDocument["employees"][number], "id" | "email">;

const normalizedEmail = (value: string | null) =>
  value ? normalizeAccountEmail(value) || null : null;

function identityChanges(previous: readonly Identity[], employees: readonly Identity[]) {
  const pending = new Map(previous.map(({ id, email }) => [id, normalizedEmail(email)]));
  const seenEmails = new Set<string>();
  const ids: string[] = [];
  const emails: (string | null)[] = [];
  for (const employee of employees) {
    const email = normalizedEmail(employee.email);
    if (email && seenEmails.has(email))
      throw new Error("Employee emails must be unique for access control.");
    if (email) seenEmails.add(email);
    if (pending.get(employee.id) === email) {
      pending.delete(employee.id);
      continue;
    }
    ids.push(employee.id);
    emails.push(email);
  }
  return { remove: [...pending.keys()], ids, emails };
}

// Both document replacement and account linking must hold this lock before resolving identities.
export async function lockIdentityDirectory(client: PoolClient) {
  await client.query("SELECT singleton FROM organization_documents WHERE singleton FOR UPDATE");
}

export async function syncEmployeeIdentities(
  client: PoolClient,
  previous: readonly Identity[],
  employees: readonly Identity[],
): Promise<void> {
  const { remove, ids, emails } = identityChanges(previous, employees);
  if (remove.length) {
    const linked = await client.query(
      "SELECT 1 FROM accounts WHERE employee_id = ANY($1::uuid[]) LIMIT 1",
      [remove],
    );
    if (linked.rows.length)
      throw new Error("A linked Employee identity cannot change outside Administration.");
    // Release old unique emails before inserting either side of a swap in this transaction.
    await client.query("DELETE FROM employee_identities WHERE employee_id = ANY($1::uuid[])", [
      remove,
    ]);
  }
  if (ids.length) {
    await client.query(
      `INSERT INTO employee_identities (employee_id, normalized_email)
       SELECT * FROM unnest($1::uuid[], $2::text[])`,
      [ids, emails],
    );
  }
}
