import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type { Source } from "@/lib/modules/integrations";
import type { AuthenticatedSession } from "@/server/auth-service";
import { assertActiveSession, withDatabaseTransaction } from "@/server/database";
import { AuthorizationDeniedError } from "@/server/organization-authorization";
import { appendAuditEvent, assertSuperAdmin } from "@/server/organization-repository";
import { loadRuntimeConfig } from "@/server/runtime-config";
import { hrPurpose, seal } from "../../../../scripts/credential-seal.mjs";
import { parseChange } from "./decode";

async function authorize(client: PoolClient, session: AuthenticatedSession) {
  if (session.role.systemKey !== "superAdmin") throw new AuthorizationDeniedError();
  await assertActiveSession(client, session.account.id, session.sessionId);
  await assertSuperAdmin(client, session.account.id);
}

async function changeSource(client: PoolClient, session: AuthenticatedSession, value: unknown) {
  const change = parseChange(value);
  const id = change.id ?? randomUUID();
  await client.query("SELECT pg_advisory_xact_lock(hashtext('org-tools:hr-sources'))");
  const existing = (
    await client.query<Source>(
      "SELECT history,settings,revision FROM hr_sources WHERE id=$1 FOR UPDATE",
      [id],
    )
  ).rows[0];
  if ((existing?.revision ?? null) !== change.revision) throw new SyntaxError();
  if (change.type === "remove") {
    await client.query("DELETE FROM hr_sources WHERE id=$1", [id]);
  } else {
    const { settings, password } = change;
    if (
      existing &&
      (existing.settings.url !== settings.url || existing.settings.user !== settings.user)
    )
      throw new SyntaxError();
    if (!existing && (await client.query("SELECT 1 FROM hr_sources OFFSET 19 LIMIT 1")).rowCount)
      throw new SyntaxError();
    const credential = password
      ? seal(loadRuntimeConfig().sealingKey, id, hrPurpose(settings), password)
      : null;
    const history = [
      { event: "saved", at: new Date().toISOString() },
      ...(existing?.history ?? []),
    ].slice(0, 50);
    await client.query(
      `INSERT INTO hr_sources (id,revision,settings,credential,history) VALUES ($1,$2,$3,$4,$5)
    ON CONFLICT(id) DO UPDATE SET revision=$2,settings=$3,credential=COALESCE($4,hr_sources.credential),
    history=$5,enabled=false,next_run=NULL,modified=clock_timestamp()`,
      [id, randomUUID(), settings, credential, JSON.stringify(history)],
    );
  }
  await appendAuditEvent(client, {
    action: `integration.${change.type}`,
    actorAccountId: session.account.id,
    correlationId: randomUUID(),
    targetIds: [id],
    result: "succeeded",
  });
}

export function sources(session: AuthenticatedSession, command?: unknown) {
  return withDatabaseTransaction(async (client) => {
    await authorize(client, session);
    if (command !== undefined) await changeSource(client, session, command);
    return (
      await client.query<Source>(
        "SELECT id,revision,settings,enabled,history FROM hr_sources ORDER BY modified DESC,id",
      )
    ).rows;
  });
}
