import type { PoolClient } from "pg";

const batchSize = 256;

// Keep timestamp precision and tie breaking in PostgreSQL. The caller owns the transaction.
// On a failed read its rollback also releases the transaction-local cursor.
export async function* auditPages(client: PoolClient, maximum: number) {
  await client.query(`DECLARE backup_history NO SCROLL CURSOR FOR
    SELECT id::text, actor_account_id::text, action, target_ids, result, correlation_id::text, created_at
    FROM audit_events ORDER BY created_at, audit_events.id`);
  let count = 0;
  try {
    while (true) {
      const { rows } = await client.query(`FETCH FORWARD ${batchSize} FROM backup_history`);
      count += rows.length;
      if (count > maximum) throw new Error("invalid_backup");
      if (rows.length) yield rows;
      if (rows.length < batchSize) return;
    }
  } finally {
    await client.query("CLOSE backup_history");
  }
}

// Organization documents contain nested Views, image data and Employee arrays. Only
// stringify individual scalars. Dates come from pg, and optional properties can be absent.
function* tokens(value: unknown): Generator<string> {
  if (Array.isArray(value)) {
    yield "[";
    for (const [index, row] of value.entries()) {
      if (index) yield ",";
      yield* tokens(row);
    }
    yield "]";
  } else if (value !== null && typeof value === "object" && !(value instanceof Date)) {
    yield "{";
    let separator = "";
    for (const [key, item] of Object.entries(value)) {
      if (item === undefined) continue;
      yield separator + JSON.stringify(key) + ":";
      separator = ",";
      yield* tokens(item);
    }
    yield "}";
  } else {
    yield JSON.stringify(value) ?? "null";
  }
}

// At most three UTF-8 bytes per UTF-16 code unit. Preserve surrogate pairs across writes.
function* chunks(parts: Iterable<string>): Generator<Buffer> {
  const size = 16 * 1024;
  let pending = "";
  for (const part of parts) {
    let offset = 0;
    while (part.length - offset + pending.length >= size) {
      let end = offset + size - pending.length;
      const last = part.charCodeAt(end - 1);
      if (last >= 0xd800 && last <= 0xdbff) end--;
      yield Buffer.from(pending + part.slice(offset, end), "utf8");
      pending = "";
      offset = end;
    }
    pending += part.slice(offset);
  }
  if (pending) yield Buffer.from(pending, "utf8");
}

function* rowsJson(rows: unknown[], first: boolean) {
  for (const row of rows) {
    if (!first) yield ",";
    first = false;
    yield JSON.stringify(row);
  }
}

export async function* serializeBackup(
  payload: Record<string, unknown>,
  maximum: number,
  history?: AsyncIterable<unknown[]>,
) {
  let remaining = maximum;
  function* emit(parts: Iterable<string>) {
    for (const bytes of chunks(parts)) {
      remaining -= bytes.length;
      if (remaining < 0) throw new RangeError("backup_too_large");
      yield bytes;
    }
  }
  let separator = "{";
  for (const [key, value] of Object.entries(payload)) {
    yield* emit([separator + JSON.stringify(key) + ":"]);
    separator = ",";
    if (Array.isArray(value)) {
      yield* emit(["["]);
      let first = true;
      const pages = key === "auditEvents" && history ? history : [value];
      for await (const rows of pages) {
        yield* emit(rowsJson(rows, first));
        if (rows.length) first = false;
      }
      yield* emit(["]"]);
    } else {
      yield* emit(tokens(value));
    }
  }
  yield* emit(["}"]);
}

export function backupStream(segments: readonly Buffer[]) {
  let index = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      const bytes = segments[index++];
      if (bytes) controller.enqueue(bytes);
      else controller.close();
    },
  });
}
