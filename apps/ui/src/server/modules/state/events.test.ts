import { EventEmitter } from "node:events";
import type { Pool } from "pg";
import { afterEach, expect, it, vi } from "vitest";
import { stateEvents } from "./events";

function database() {
  vi.useFakeTimers();
  const client = Object.assign(new EventEmitter(), {
    query: vi.fn().mockResolvedValue({}),
    release: vi.fn(),
  });
  const connect = vi.fn().mockResolvedValue(client);
  const query = vi.fn().mockImplementation(async (_sql: string, [ids]: [string[]]) => ({
    rows: ids.map((_, i) => ({ ordinal: i + 1, id: null, start_id: "5" })),
  }));
  return { client, connect, query, pool: { connect, query } as unknown as Pool };
}

afterEach(() => {
  vi.useRealTimers();
});

it("shares a listener, retries after interruption and releases the last subscription", async () => {
  const { client, connect, query, pool } = database();
  const first = await stateEvents(pool, "first", "1");
  const second = await stateEvents(pool, "second", "2");
  await vi.advanceTimersByTimeAsync(0);
  expect(connect).toHaveBeenCalledOnce();
  expect(client.query).toHaveBeenCalledWith("LISTEN org_tools_state");
  query.mockClear();
  client.emit("notification");
  await vi.advanceTimersByTimeAsync(0);
  expect(query).toHaveBeenCalledOnce();
  expect(query.mock.calls[0]?.[0]).toContain("account_id = s.account_id");
  await first.cancel();
  expect(client.release).not.toHaveBeenCalled();
  client.emit("error", new Error("listener disconnected"));
  await vi.advanceTimersByTimeAsync(15000);
  expect(connect).toHaveBeenCalledTimes(2);
  await second.cancel();
  expect(client.release).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});

it("cancels a pending read without double close", async () => {
  const { client, query, pool } = database();
  let finish!: (value: unknown) => void;
  query.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const stream = await stateEvents(pool, "first", "5");
  client.emit("notification");
  client.emit("notification");
  await stream.cancel();
  finish({ rows: [] });
  await vi.advanceTimersByTimeAsync(0);
  expect(query).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it("retains large cursor precision, pages in order and closes a revoked session", async () => {
  const { pool, query } = database();
  const markers = Array.from({ length: 100 }, (_, i) => ({
    ordinal: 1,
    id: String(9007199254740993n + BigInt(i)),
    event_kind: "security",
    organization_revision: "2",
    security_revision: "3",
  }));
  query.mockResolvedValueOnce({ rows: markers }).mockResolvedValueOnce({ rows: [] });
  const reader = (await stateEvents(pool, "first", "9007199254740992")).getReader();
  const decoder = new TextDecoder();
  for (const marker of markers) {
    expect(decoder.decode((await reader.read()).value)).toContain(
      `id: ${marker.id}\nevent: security`,
    );
  }
  expect(query.mock.calls[1]?.[1]).toEqual([["first"], [markers.at(-1)?.id], 100]);
  expect(decoder.decode((await reader.read()).value)).toContain("event: session");
  expect((await reader.read()).done).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

it.each([10, 50, 100, 101])(
  "bounds queries for %i subscriptions and keeps tab cursors distinct",
  async (count) => {
    const { pool, client, query } = database();
    const streams = await Promise.all(
      Array.from({ length: count }, (_, i) => stateEvents(pool, "same", String(i))),
    );
    await vi.advanceTimersByTimeAsync(0);
    query.mockClear();
    client.emit("notification");
    await vi.advanceTimersByTimeAsync(0);
    expect(query).toHaveBeenCalledTimes(Math.ceil(count / 100));
    expect(query.mock.calls.flatMap((call) => call[1][1])).toEqual(
      Array.from({ length: count }, (_, i) => String(i)),
    );
    await Promise.all(streams.map((stream) => stream.cancel()));
    expect(vi.getTimerCount()).toBe(0);
  },
);

it("routes only matching rows, expires a missing session and skips unrelated heartbeats", async () => {
  const { pool, client, query } = database();
  const streams = await Promise.all(
    ["one", "two", "three"].map((id) => stateEvents(pool, id, null)),
  );
  const readers = streams.map((stream) => stream.getReader());
  const decoder = new TextDecoder();
  await vi.advanceTimersByTimeAsync(0);
  for (const reader of readers)
    expect(decoder.decode((await reader.read()).value)).toContain("keep-alive");
  const [first, second, third] = readers;
  if (!first || !second || !third) throw new Error("Missing subscriptions");
  query.mockClear();
  query.mockResolvedValueOnce({
    rows: [
      { ordinal: 1, id: "6", event_kind: "ui", organization_revision: "3", security_revision: "1" },
      { ordinal: 3, id: null },
    ],
  });
  client.emit("notification");
  await vi.advanceTimersByTimeAsync(0);
  expect(query.mock.calls[0]?.[1][1]).toEqual(["5", "5", "5"]);
  expect(decoder.decode((await first.read()).value)).toContain("id: 6\nevent: ui");
  expect(decoder.decode((await second.read()).value)).toContain("event: session");
  expect((await second.read()).done).toBe(true);
  const thirdOutput = vi.fn();
  const receive = third.read().then((chunk) => thirdOutput(decoder.decode(chunk.value)));
  await vi.advanceTimersByTimeAsync(14999);
  expect(thirdOutput).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  await receive;
  expect(thirdOutput).toHaveBeenCalledWith(": keep-alive\n\n");
  expect(query.mock.calls[1]?.[1][1]).toEqual(["6", "5"]);
  await first.cancel();
  await third.cancel();
  expect(vi.getTimerCount()).toBe(0);
});

it("isolates failed reads by pool and closes each affected stream once", async () => {
  const first = database();
  const other = database();
  const streams = await Promise.all([
    stateEvents(first.pool, "first", "1"),
    stateEvents(other.pool, "second", "2"),
  ]);
  await vi.advanceTimersByTimeAsync(0);
  first.query.mockRejectedValueOnce(new Error("Database unavailable"));
  first.client.emit("notification");
  await vi.advanceTimersByTimeAsync(0);
  expect(first.client.release).toHaveBeenCalledOnce();
  expect(other.client.release).not.toHaveBeenCalled();
  await Promise.all(streams.map((stream) => stream.cancel()));
  expect(vi.getTimerCount()).toBe(0);
});
