import type { PoolClient } from "pg";
import type { AuthenticatedSession } from "@/server/auth-service";
import { assertActiveSession, withDatabaseTransaction } from "@/server/database";
import { AuthorizationDeniedError } from "@/server/organization-authorization";
import { assertSuperAdmin } from "@/server/organization-repository";
import type { PrivateSource } from "./odata";
export async function authorize(client: PoolClient, session: AuthenticatedSession) {
  if (session.role.systemKey !== "superAdmin") throw new AuthorizationDeniedError();
  await assertActiveSession(client, session.account.id, session.sessionId);
  await assertSuperAdmin(client, session.account.id);
}

export async function readSource(session: AuthenticatedSession, id: string, revision: string) {
  return withDatabaseTransaction(async (client) => {
    await authorize(client, session);
    const found = (
      await client.query<PrivateSource>("SELECT * FROM hr_sources WHERE id=$1 AND revision=$2", [
        id,
        revision,
      ])
    ).rows[0];
    if (!found) throw new SyntaxError();
    return found;
  });
}
