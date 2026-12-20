import type { Pool, PoolClient } from "pg";

const listeners = new WeakMap<Pool, Wakeups>();

// A notification only schedules a read. Authorization and cursors stay with each stream.
class Wakeups {
  private readonly subscribers = new Set<(heartbeat: boolean) => void>();
  private connection?: PoolClient | undefined;
  private connecting = false;
  private readonly fallback: ReturnType<typeof setInterval>;

  constructor(private readonly pool: Pool) {
    this.fallback = setInterval(() => {
      void this.listen();
      for (const read of this.subscribers) read(true);
    }, 15_000);
  }

  private wake = () => {
    for (const read of this.subscribers) read(false);
  };

  private disconnect = () => {
    const client = this.connection;
    if (!client) return;
    this.connection = undefined;
    client.off("notification", this.wake);
    client.off("error", this.disconnect);
    client.off("end", this.disconnect);
    // Destroy a listening connection instead of returning its LISTEN state to another caller.
    client.release(true);
  };

  private async listen() {
    if (this.connection || this.connecting) return;
    this.connecting = true;
    try {
      const client = await this.pool.connect();
      if (!this.subscribers.size) {
        client.release();
        return;
      }
      this.connection = client;
      client.on("notification", this.wake);
      client.on("error", this.disconnect);
      client.on("end", this.disconnect);
      await client.query("LISTEN org_tools_state");
      this.wake();
    } catch {
      this.disconnect();
    } finally {
      this.connecting = false;
    }
  }

  subscribe(read: (heartbeat: boolean) => void) {
    this.subscribers.add(read);
    void this.listen();
    return () => {
      if (!this.subscribers.delete(read) || this.subscribers.size) return;
      clearInterval(this.fallback);
      listeners.delete(this.pool);
      this.disconnect();
    };
  }
}

export function subscribe(pool: Pool, read: (heartbeat: boolean) => void) {
  let listener = listeners.get(pool);
  if (!listener) {
    listener = new Wakeups(pool);
    listeners.set(pool, listener);
  }
  return listener.subscribe(read);
}
