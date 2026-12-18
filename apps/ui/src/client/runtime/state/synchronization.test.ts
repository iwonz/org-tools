import { afterEach, describe, expect, it, vi } from "vitest";
import { SyncCoordinator } from "./coordinator";

function deferred<T>() {
  let resolve!: (result: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const setup = () => {
  vi.useFakeTimers();
  const document = vi.fn(async () => {});
  const preferences = vi.fn(async () => "42");
  const failed = vi.fn();
  const pending = vi.fn();
  const apply = vi.fn();
  const refresh = vi.fn(async (kind: string, current: () => boolean) => {
    if (current()) apply(kind);
  });
  const sync = new SyncCoordinator({ document, preferences, failed, pending, refresh });
  return { sync, document, preferences, refresh, pending, failed, apply };
};

afterEach(() => {
  vi.useRealTimers();
});

describe("state synchronization", () => {
  it("flushes a language change once after consecutive document edits", async () => {
    const { sync, document, preferences } = setup();
    const first = deferred<void>();
    document.mockReturnValueOnce(first.promise);
    sync.documentChanged();
    sync.preferencesChanged();
    const flushed = sync.flushPreferences();
    sync.documentChanged();
    await vi.advanceTimersByTimeAsync(500);
    expect(preferences).not.toHaveBeenCalled();
    first.resolve();
    await expect(flushed).resolves.toBe(true);
    expect(document).toHaveBeenCalledTimes(2);
    expect(preferences).toHaveBeenCalledTimes(1);
    expect(document.mock.invocationCallOrder[1]).toBeLessThan(
      preferences.mock.invocationCallOrder[0] ?? 0,
    );
  });
  it("cancels dependent preferences after a rejected document", async () => {
    const { sync, document, preferences, failed } = setup();
    document.mockRejectedValueOnce(new Error("conflict"));
    sync.documentChanged();
    sync.preferencesChanged();
    await expect(sync.flushPreferences()).resolves.toBe(false);
    await vi.advanceTimersByTimeAsync(500);
    expect(preferences).not.toHaveBeenCalled();
    expect(failed).toHaveBeenCalledOnce();
  });
  it("keeps a document edit queued during a failed preference write", async () => {
    const { sync, document, preferences, failed } = setup();
    const write = deferred<string>();
    preferences.mockReturnValueOnce(write.promise);
    const saved = sync.flushPreferences();
    sync.documentChanged();
    write.reject(new Error("not saved"));
    await expect(saved).resolves.toBe(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(failed).toHaveBeenCalledOnce();
    expect(document).toHaveBeenCalledOnce();
  });
  it("coalesces early events and filters the local acknowledgement", async () => {
    const { sync, preferences, refresh } = setup();
    const write = deferred<string>();
    preferences.mockReturnValueOnce(write.promise);
    const flushed = sync.flushPreferences();
    sync.uiEvent("6");
    sync.uiEvent("7");
    sync.uiEvent("8");
    expect(refresh).not.toHaveBeenCalled();
    write.resolve("7");
    await flushed;
    await vi.advanceTimersByTimeAsync(0);
    expect(refresh).toHaveBeenCalledOnce();
    await sync.flushPreferences();
    sync.uiEvent("42");
    expect(refresh).toHaveBeenCalledOnce();
  });
  it("does not apply a peer read superseded by a local gesture", async () => {
    const { sync, refresh, apply } = setup();
    const snapshot = deferred<void>();
    refresh.mockImplementationOnce(async (kind, current) => {
      await snapshot.promise;
      if (current()) apply(kind);
    });
    sync.refresh("ui");
    sync.documentChanged();
    snapshot.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(apply).not.toHaveBeenCalled();
  });
  it("serializes a peer selection behind a document refresh", async () => {
    const { sync, refresh, apply } = setup();
    const snapshot = deferred<void>();
    refresh.mockImplementationOnce(async (kind, current) => {
      await snapshot.promise;
      if (current()) apply(kind);
    });
    sync.refresh("organization");
    sync.uiEvent("5");
    expect(refresh).toHaveBeenCalledOnce();
    snapshot.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(apply.mock.calls).toEqual([["organization"], ["ui"]]);
  });
  it("drops completions and cancels timers on disposal", async () => {
    const { sync, document, preferences, failed, pending } = setup();
    const first = deferred<void>();
    document.mockReturnValueOnce(first.promise);
    sync.documentChanged();
    sync.preferencesChanged();
    sync.dispose();
    first.reject(new Error("unmounted"));
    await vi.advanceTimersByTimeAsync(500);
    expect(failed).not.toHaveBeenCalled();
    expect(preferences).not.toHaveBeenCalled();
    expect(pending.mock.calls).toEqual([[true]]);
  });
});
