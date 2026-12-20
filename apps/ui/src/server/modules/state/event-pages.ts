import type { Pool } from "pg";

type Marker = {
  id: string | null;
  event_kind: "ui" | "organization" | "security" | "restore";
  organization_revision: string;
  security_revision: string;
  start_id: string | null;
};
type Subscription = {
  sessionId: string;
  cursor: string | null;
  resolve: (markers: Marker[]) => void;
  reject: (error: unknown) => void;
};

export const pageSize = 100;
const groupSize = 100;
const queues = new WeakMap<Pool, Subscription[]>();

// Ordinals distinguish multiple tabs with the same session and different cursors.
// Null cursors start at the current high water mark in this same statement.
const selectPages = `
  SELECT pending.position::int AS ordinal,
         CASE WHEN pending.after_id IS NULL THEN (SELECT COALESCE(max(id),0)::text FROM server_events) END AS start_id,
         e.id::text, e.event_kind, e.organization_revision::text, e.security_revision::text
  FROM unnest($1::uuid[], $2::bigint[]) WITH ORDINALITY AS pending(session_id,after_id,position)
  JOIN sessions s ON s.id = pending.session_id
  LEFT JOIN LATERAL (
    SELECT id,event_kind,organization_revision,security_revision
    FROM server_events
    WHERE id > pending.after_id AND (event_kind <> 'ui' OR account_id = s.account_id)
    ORDER BY id LIMIT $3
  ) e ON TRUE
  WHERE s.revoked_at IS NULL AND s.idle_expires_at > clock_timestamp()
    AND s.absolute_expires_at > clock_timestamp()
  ORDER BY pending.position, e.id`;

async function dispatch(pool: Pool, group: Subscription[]) {
  try {
    const { rows } = await pool.query<Marker & { ordinal: number }>(selectPages, [
      group.map((item) => item.sessionId),
      group.map((item) => item.cursor),
      pageSize,
    ]);
    const results = group.map((): Marker[] => []);
    for (const row of rows) {
      const page = results[row.ordinal - 1];
      if (!page) throw new Error("Unknown subscription");
      page.push(row);
    }
    for (const [index, item] of group.entries()) item.resolve(results[index] ?? []);
  } catch (error) {
    for (const item of group) item.reject(error);
  }
}

export function readPage(pool: Pool, sessionId: string, cursor: string | null) {
  return new Promise<Marker[]>((resolve, reject) => {
    let queue = queues.get(pool);
    if (!queue) {
      queue = [];
      queues.set(pool, queue);
      const pending = queue;
      queueMicrotask(() => {
        queues.delete(pool);
        for (let i = 0; i < pending.length; i += groupSize)
          void dispatch(pool, pending.slice(i, i + groupSize));
      });
    }
    queue.push({ sessionId, cursor, resolve, reject });
  });
}
