import type { Pool } from "pg";
import { pageSize, readPage } from "./event-pages";
import { subscribe } from "./wakeups";

const encoder = new TextEncoder();

export async function stateEvents(pool: Pool, sessionId: string, lastEventId: string | null) {
  let cursor =
    lastEventId && /^\d{1,19}$/u.test(lastEventId) && BigInt(lastEventId) <= 9223372036854775807n
      ? lastEventId
      : null;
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
      let heartbeat = false;
      const read = async (keepAlive = false) => {
        heartbeat ||= keepAlive;
        if (closed) return;
        requested = true;
        if (reading) return;
        reading = true;
        try {
          while (requested && !closed) {
            requested = false;
            // A valid session without new events yields a single row with a null ID.
            const rows = await readPage(pool, sessionId, cursor);
            if (closed) return;
            if (!rows.length) {
              send('event: session\ndata: {"expired":true}\n\n');
              close();
              return;
            }
            if (cursor === null) cursor = rows[0]?.start_id ?? "0";
            for (const row of rows) {
              if (!row.id) break;
              cursor = row.id;
              const data = JSON.stringify({
                organizationRevision: Number(row.organization_revision),
                securityRevision: Number(row.security_revision),
              });
              send(`id: ${cursor}\nevent: ${row.event_kind}\ndata: ${data}\n\n`);
            }
            if (rows.length === pageSize) requested = true;
          }
          if (!closed && heartbeat) send(": keep-alive\n\n");
          heartbeat = false;
        } catch {
          close();
        } finally {
          reading = false;
        }
      };
      unsubscribe = subscribe(pool, (keepAlive) => void read(keepAlive));
      void read(true);
    },
    cancel: dispose,
  });
}
