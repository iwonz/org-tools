import type { Pool } from "pg";
import { subscribe } from "./wakeups";

type Marker = {
  id: string | null;
  event_kind: "ui" | "organization" | "security" | "restore";
  organization_revision: string;
  security_revision: string;
};

const batch = 100;
const encoder = new TextEncoder();

export async function stateEvents(pool: Pool, sessionId: string, lastEventId: string | null) {
  let cursor =
    lastEventId && /^\d{1,19}$/u.test(lastEventId) && BigInt(lastEventId) <= 9223372036854775807n
      ? lastEventId
      : ((
          await pool.query<{ id: string }>(
            "SELECT COALESCE(max(id), 0)::text AS id FROM server_events",
          )
        ).rows[0]?.id ?? "0");
  let closed = false;
  let unsubscribe: (() => void) | undefined;
  const dispose = () => {
    closed = true;
    unsubscribe?.();
    unsubscribe = undefined;
  };

  return new ReadableStream<Uint8Array>({
    start(controller) {
      let reading = false;
      let requested = false;
      const send = (value: string) => controller.enqueue(encoder.encode(value));
      const close = () => {
        if (closed) return;
        dispose();
        controller.close();
      };
      const read = async () => {
        if (closed) return;
        requested = true;
        if (reading) return;
        reading = true;
        try {
          while (requested && !closed) {
            requested = false;
            // A valid session without new events yields a single row with a null ID.
            const { rows } = await pool.query<Marker>(
              `SELECT e.id::text, e.event_kind, e.organization_revision::text, e.security_revision::text
               FROM sessions s
               LEFT JOIN LATERAL (
                 SELECT id, event_kind, organization_revision, security_revision FROM server_events
                 WHERE id > $2 AND (event_kind <> 'ui' OR account_id = s.account_id)
                 ORDER BY id LIMIT $3
               ) e ON TRUE
               WHERE s.id = $1 AND s.revoked_at IS NULL AND s.idle_expires_at > clock_timestamp()
                 AND s.absolute_expires_at > clock_timestamp()
               ORDER BY e.id`,
              [sessionId, cursor, batch],
            );
            if (closed) return;
            if (!rows.length) {
              send('event: session\ndata: {"expired":true}\n\n');
              close();
              return;
            }
            for (const row of rows) {
              if (!row.id) break;
              cursor = row.id;
              const data = JSON.stringify({
                organizationRevision: Number(row.organization_revision),
                securityRevision: Number(row.security_revision),
              });
              send(`id: ${cursor}\nevent: ${row.event_kind}\ndata: ${data}\n\n`);
            }
            if (rows.length === batch) requested = true;
          }
          if (!closed) send(": keep-alive\n\n");
        } catch {
          close();
        } finally {
          reading = false;
        }
      };
      unsubscribe = subscribe(pool, () => void read());
      void read();
    },
    cancel: dispose,
  });
}
