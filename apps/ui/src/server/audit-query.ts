import type { AuditEvent, AuditPage } from "@org-tools/types";
import type { Pool } from "pg";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const filters = new Set(["actor", "action", "result", "date", "q", "before"]);
const pageSize = 25;

export async function readAuditPage(pool: Pool, params: URLSearchParams): Promise<AuditPage> {
  for (const [key, value] of params) {
    if (!filters.has(key) || !value || params.getAll(key).length !== 1) throw new SyntaxError();
  }
  const values: string[] = [];
  const conditions: string[] = [];
  const bind = (value: string) => `$${values.push(value)}`;
  const actor = params.get("actor");
  if (actor === "unknown") conditions.push("e.actor_account_id IS NULL");
  else if (actor) {
    if (!uuid.test(actor)) throw new SyntaxError();
    conditions.push(`e.actor_account_id = ${bind(actor)}::uuid`);
  }
  const action = params.get("action");
  if (action) {
    if (!/^[a-z0-9._/-]{1,100}$/u.test(action)) throw new SyntaxError();
    conditions.push(`e.action = ${bind(action)}`);
  }
  const result = params.get("result");
  if (result) {
    if (!["allowed", "denied", "failed", "succeeded"].includes(result)) throw new SyntaxError();
    conditions.push(`e.result = ${bind(result)}`);
  }
  const date = params.get("date");
  if (date) {
    const start = new Date(date + "T00:00:00Z");
    if (
      !/^\d{4}-\d{2}-\d{2}$/u.test(date) ||
      !Number.isFinite(start.valueOf()) ||
      start.getUTCFullYear() < 1 ||
      start.toISOString().slice(0, 10) !== date
    )
      throw new SyntaxError();
    conditions.push(
      `e.created_at >= ${bind(start.toISOString())}::timestamptz AND e.created_at < ${bind(new Date(start.valueOf() + 86400000).toISOString())}::timestamptz`,
    );
  }
  const query = params.get("q");
  if (query) {
    if (query.length > 128 || query.includes("\0")) throw new SyntaxError();
    conditions.push(
      `strpos(lower(concat_ws(' ', e.action, e.correlation_id, e.target_ids, a.email, e.actor_account_id)),lower(${bind(query)}::text))>0`,
    );
  }
  const before = params.get("before");
  if (before) {
    if (!uuid.test(before)) throw new SyntaxError();
    // Compare at PostgreSQL timestamp precision, even when multiple rows share a millisecond.
    conditions.push(
      `(e.created_at,e.id)<(SELECT created_at,id FROM audit_history WHERE id=${bind(before)}::uuid)`,
    );
  }
  const { rows } = await pool.query<AuditEvent>(
    `SELECT e.id::text, e.action, e.result, e.actor_account_id::text AS "actorAccountId",
 e.target_ids AS "targetIds", e.correlation_id::text AS "correlationId", e.created_at AS "createdAt"
 FROM audit_history e ${query ? "LEFT JOIN accounts a ON a.id = e.actor_account_id" : ""}
 ${conditions.length ? "WHERE " + conditions.join(" AND ") : ""}
 ORDER BY e.created_at DESC,e.id DESC LIMIT ${pageSize + 1}`,
    values,
  );
  return {
    events: rows.slice(0, pageSize),
    next: rows.length > pageSize ? (rows[pageSize - 1]?.id ?? null) : null,
  };
}
