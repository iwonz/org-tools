import { createHash, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type { Plan, Review, Source } from "@/lib/modules/integrations";
import { parseOrganizationDocument } from "@/lib/org-file";
import type { AuthenticatedSession } from "@/server/auth-service";
import { withDatabaseTransaction } from "@/server/database";
import {
  lockIdentityDirectory,
  persistDocument,
  syncEmployeeIdentities,
} from "@/server/modules/state";
import { organizationEvents } from "@/server/organization-audit";
import {
  appendAuditEvent,
  notifyOrganization,
  OrganizationRepository,
  readOrganizationSnapshot,
} from "@/server/organization-repository";
import { identifier } from "@/server/provider-settings";
import { exactRecord } from "@/server/request-security";
import { assertSchemaReady } from "@/server/schema-readiness";
import { snapshot } from "./adapter";
import { authorize, readSource } from "./authority";
import { type Account, decide } from "./lifecycle";
import { allowedRoot, clientFor, type PrivateSource } from "./odata";
import { type Link, parsePlan, setup } from "./plan";
import { structure, type TeamLink } from "./structure";

type Stored = PrivateSource & { plan: Plan | null; managed_units: TeamLink[] };
type Session = AuthenticatedSession | null;
async function current(client: PoolClient, source: Source, session: Session) {
  if (session) await authorize(client, session);
  const { rows } = await client.query<Stored>(
    "SELECT * FROM hr_sources WHERE id=$1 AND revision=$2 FOR UPDATE",
    [source.id, source.revision],
  );
  const saved = rows[0];
  if (!saved || (!session && !saved.enabled)) throw new SyntaxError();
  return saved;
}
async function finish(
  client: PoolClient,
  source: Stored,
  session: Session,
  event: Source["history"][number],
  plan = source.plan,
  correlationId = randomUUID(),
) {
  const enabled = event.event !== "paused" && source.settings.minutes > 0;
  await client.query(
    `UPDATE hr_sources SET revision=$2,plan=$3,enabled=$4,history=$5,
 next_run=CASE WHEN $4 THEN clock_timestamp()+make_interval(mins=>$6) ELSE NULL END WHERE id=$1`,
    [
      source.id,
      randomUUID(),
      plan,
      enabled,
      JSON.stringify([event, ...source.history].slice(0, 50)),
      source.settings.minutes,
    ],
  );
  await appendAuditEvent(client, {
    actorAccountId: session?.account.id ?? null,
    correlationId,
    action: event.event === "paused" ? "integration.pause" : "integration.sync",
    targetIds: [source.id],
    result: event.event === "error" ? "failed" : "succeeded",
  });
}
type Command = { type: "inspect" | "preview" | "apply"; plan?: unknown; digest?: unknown };
async function execute(source: PrivateSource, session: Session, command: Command) {
  if (session && !allowedRoot(source.settings.url)) return { blocked: true };
  const data = await snapshot(clientFor(source), source.settings.profile);
  return withDatabaseTransaction(async (client) => {
    await lockIdentityDirectory(client);
    const saved = await current(client, source, session);
    const local = await readOrganizationSnapshot(client);
    const org = local.organization;
    if (command.type === "inspect") return setup(data, org, saved.plan);
    const plan = parsePlan(session ? command.plan : saved.plan, data, org);
    const links = (await client.query<Link>("SELECT * FROM hr_people ORDER BY employee_id")).rows;
    const accounts = (
      await client.query<Account>(
        `SELECT a.id,a.employee_id,r.system_key AS role,a.status FROM accounts a
    JOIN roles r ON r.id=a.role_id JOIN hr_people h ON h.employee_id=a.employee_id
    WHERE h.source_id=$1 ORDER BY a.id FOR UPDATE OF a`,
        [source.id],
      )
    ).rows;
    const result = decide(source.id, data, org, plan, links, accounts, !!session);
    const { summary, employees, attach } = result;
    const teams = structure(
      { ...org, employees },
      data,
      [...links.filter((l) => l.source_id === source.id), ...attach],
      saved.managed_units,
      plan.syncTeams,
      !!session,
      summary.skipped > 0,
    );
    const digest = createHash("sha256")
      .update(
        JSON.stringify([
          source.id,
          source.revision,
          data,
          links,
          accounts,
          saved.managed_units,
          teams.held,
          plan,
          local.revision,
          local.securityRevision,
        ]),
      )
      .digest("hex");
    if (command.type === "preview") {
      const review: Review = { digest, ...summary, teams: teams.changes, held: teams.held };
      if (Buffer.byteLength(JSON.stringify(review)) > 16 * 1024 * 1024) throw new SyntaxError();
      return review;
    }
    if (
      session &&
      (command.digest !== digest ||
        teams.held ||
        (summary.skipped === summary.rows.length && !teams.changes.length))
    )
      throw new SyntaxError();
    const correlationId = randomUUID();
    if (summary.created || summary.updated || teams.changes.length) {
      const next = parseOrganizationDocument({ ...org, employees, views: teams.views });
      await syncEmployeeIdentities(client, org.employees, next.employees);
      await persistDocument(client, org, next, local.revision + 1, false);
      await notifyOrganization(client, local.revision + 1, local.securityRevision);
      for (const event of organizationEvents(org, next))
        await appendAuditEvent(client, {
          ...event,
          actorAccountId: session?.account.id ?? null,
          correlationId,
          result: "succeeded",
        });
    }
    if (teams.changes.length)
      await client.query("UPDATE hr_sources SET managed_units=$2 WHERE id=$1", [
        source.id,
        JSON.stringify(teams.managed),
      ]);
    if (attach.length)
      await client.query(
        "INSERT INTO hr_people SELECT * FROM jsonb_populate_recordset(NULL::hr_people,$1::jsonb)",
        [JSON.stringify(attach)],
      );
    if (result.updates.length)
      await client.query(
        `UPDATE hr_people h SET checkpoint=n.checkpoint FROM
    jsonb_populate_recordset(NULL::hr_people,$1::jsonb) n WHERE h.source_id=n.source_id AND h.person_id=n.person_id`,
        [JSON.stringify(result.updates)],
      );
    for (const [event, ids] of result.events) {
      await appendAuditEvent(client, {
        action: "integration." + event,
        actorAccountId: session?.account.id ?? null,
        correlationId,
        result: "succeeded",
        targetIds: ids.slice(0, 100),
      });
    }
    if (result.disable.length) {
      const disabled = await client.query(
        `UPDATE accounts SET status='disabled',updated_at=clock_timestamp() WHERE id=ANY($1::uuid[]) AND role_id=(SELECT id FROM roles WHERE system_key='employee') AND status='active'`,
        [result.disable],
      );
      if (disabled.rowCount !== result.disable.length) throw new SyntaxError();
      await client.query(
        "UPDATE sessions SET revoked_at=clock_timestamp() WHERE account_id=ANY($1::uuid[]) AND revoked_at IS NULL",
        [result.disable],
      );
      await appendAuditEvent(client, {
        action: "user.active.update",
        actorAccountId: session?.account.id ?? null,
        correlationId,
        result: "succeeded",
        targetIds: result.disable.slice(0, 100),
      });
    }
    if (result.disable.length || teams.changes.length)
      await new OrganizationRepository().incrementSecurityRevision(client, "security");
    await finish(
      client,
      saved,
      session,
      {
        at: new Date().toISOString(),
        event: "synced",
        count: summary.created + summary.updated,
        skipped: summary.skipped,
        dismissals: summary.dismissals,
        teamCount: teams.changes.length,
        held: teams.held,
      },
      plan,
      correlationId,
    );
  });
}
export async function manual(session: AuthenticatedSession, command: { type: unknown }) {
  const keys = ["type", "id", "revision"];
  const type = command.type;
  if (type === "preview" || type === "apply") keys.push("plan");
  if (type === "apply") keys.push("digest");
  const v = exactRecord(command, keys);
  const source = await readSource(session, identifier(v.id), identifier(v.revision));
  if (type === "pause")
    return withDatabaseTransaction(async (client) => {
      const saved = await current(client, source, session);
      await finish(client, saved, session, { at: new Date().toISOString(), event: "paused" });
    });
  if (type !== "inspect" && type !== "preview" && type !== "apply") throw new SyntaxError();
  return execute(source, session, { type, plan: v.plan, digest: v.digest });
}

export async function poll() {
  await assertSchemaReady();
  const source = await withDatabaseTransaction(
    async (client) =>
      (
        await client.query<Stored>(
          `UPDATE hr_sources SET next_run=clock_timestamp()+interval '4 minutes',revision=$1
 WHERE id=(SELECT id FROM hr_sources WHERE enabled AND next_run<=clock_timestamp()
 ORDER BY next_run LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`,
          [randomUUID()],
        )
      ).rows[0],
  );
  if (!source) return;
  try {
    await execute(source, null, { type: "apply" });
  } catch {
    await withDatabaseTransaction(async (client) => {
      const saved = await current(client, source, null);
      await finish(client, saved, null, { at: new Date().toISOString(), event: "error" });
    });
  }
}
export function startSchedule() {
  const runtime = globalThis as typeof globalThis & { hrTimer?: NodeJS.Timeout };
  if (runtime.hrTimer) return;
  let busy = false;
  runtime.hrTimer = setInterval(() => {
    if (busy) return;
    busy = true;
    void poll()
      .catch(() => {})
      .finally(() => {
        busy = false;
      });
  }, 15000).unref();
}
