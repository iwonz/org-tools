type Refresh = "organization" | "ui" | "reset";

type Operations = {
  document: () => Promise<void>;
  preferences: () => Promise<string>;
  refresh: (kind: Refresh, current: () => boolean) => Promise<void>;
  pending: (value: boolean) => void;
  failed: () => void;
};

// One serialized writer. A read may overlap a gesture, but cannot apply after that gesture.
export class SyncCoordinator {
  private active = true;
  private writing = false;
  private reading = false;
  private documentQueued = false;
  private uiQueued = false;
  private version = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private requested: Refresh | undefined;
  private awaitingUi = false;
  private readonly earlyEvents = new Set<string>();
  private readonly echoes = new Set<string>();
  private waiters: Array<(saved: boolean) => void> = [];

  constructor(private readonly operations: Operations) {}

  documentChanged() {
    if (!this.active) return;
    this.version++;
    this.documentQueued = true;
    void this.write();
  }

  preferencesChanged() {
    if (!this.active) return;
    this.version++;
    if (this.uiQueued) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.queueUi(), 300);
  }

  flushPreferences() {
    if (!this.active) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => {
      this.waiters.push(resolve);
      this.queueUi();
    });
  }

  private queueUi() {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.uiQueued = true;
    void this.write();
  }

  private settle(saved: boolean) {
    for (const resolve of this.waiters.splice(0)) resolve(saved);
  }

  uiEvent(id: string) {
    if (!this.active || this.echoes.delete(id)) return;
    if (this.awaitingUi) {
      this.earlyEvents.add(id);
      return;
    }
    this.refresh("ui");
  }

  private async saveUi() {
    this.uiQueued = false;
    this.awaitingUi = true;
    const batch = this.waiters.splice(0);
    let saved = false;
    try {
      const id = await this.operations.preferences();
      if (!this.active) return;
      saved = true;
      if (!this.earlyEvents.delete(id)) {
        this.echoes.add(id);
        if (this.echoes.size > 100) this.echoes.delete(this.echoes.values().next().value ?? "");
      }
    } finally {
      this.awaitingUi = false;
      if (this.earlyEvents.size) this.refresh("ui");
      this.earlyEvents.clear();
      for (const resolve of batch) resolve(saved);
    }
  }

  private async write() {
    if (this.writing || !this.active) return;
    this.writing = true;
    this.operations.pending(true);
    try {
      while (this.active && (this.documentQueued || this.uiQueued)) {
        if (this.documentQueued) {
          this.documentQueued = false;
          await this.operations.document();
        } else {
          // A failed preference write must not discard a document edited during the PUT.
          try {
            await this.saveUi();
          } catch {
            if (this.active) this.operations.failed();
          }
        }
      }
    } catch {
      this.documentQueued = false;
      this.uiQueued = false;
      clearTimeout(this.timer);
      this.timer = undefined;
      this.settle(false);
      if (this.active) this.operations.failed();
    } finally {
      this.writing = false;
      if (this.active) {
        this.operations.pending(false);
        void this.read();
      }
    }
  }

  refresh(kind: Refresh) {
    if (!this.active) return;
    if (!this.requested || kind === "reset" || (kind === "ui" && this.requested !== "reset"))
      this.requested = kind;
    void this.read();
  }

  private async read() {
    if (this.reading || this.writing || this.timer !== undefined || !this.active || !this.requested)
      return;
    const kind = this.requested;
    this.requested = undefined;
    this.reading = true;
    const version = this.version;
    const current = () => this.active && version === this.version;
    try {
      await this.operations.refresh(kind, current);
    } catch {
      if (current()) this.operations.failed();
    } finally {
      this.reading = false;
      if (!current() && kind !== "ui") this.refresh(kind);
      else void this.read();
    }
  }

  dispose() {
    this.active = false;
    clearTimeout(this.timer);
    this.settle(false);
  }
}
