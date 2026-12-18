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
  const query = vi.fn().mockResolvedValue({ rows: [{ id: null }] });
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
  expect(query).toHaveBeenCalledTimes(2);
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
  expect(query.mock.calls[1]?.[1]).toEqual(["first", markers.at(-1)?.id, 100]);
  expect(decoder.decode((await reader.read()).value)).toContain("event: session");
  expect((await reader.read()).done).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});
