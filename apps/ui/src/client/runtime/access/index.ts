import type { AdminCommand, AdminCommandResult, AdminData } from "@org-tools/types";
import { makeObservable, observableRef, runInAction } from "mobx";
import { readAdministration, sendAdminCommand } from "@/client/runtime/state";

export class AdministrationDirectory {
  data: AdminData | null = null;
  busy = false;
  error: "command" | "read" | null = null;
  private lifetime: symbol | null = null;

  constructor(private readonly token: string | null) {
    makeObservable(this, { data: observableRef, busy: observableRef, error: observableRef });
  }

  connect = () => {
    const lifetime = Symbol();
    this.lifetime = lifetime;
    void this.reload();
    return () => {
      if (this.lifetime !== lifetime) return;
      this.lifetime = null;
      runInAction(() => {
        this.data = null;
        this.busy = false;
        this.error = null;
      });
    };
  };

  reload = () => this.run();
  command = (value: AdminCommand) => this.run(value);

  private async run(command?: AdminCommand): Promise<AdminCommandResult | null> {
    const lifetime = this.lifetime;
    if (!lifetime || this.busy || !this.token) return null;
    if (command && (!this.data || this.error === "read")) return null;
    runInAction(() => {
      this.busy = true;
      this.error = null;
    });
    let result: AdminCommandResult | null = null;
    try {
      if (command) {
        const response = await sendAdminCommand(this.token, command);
        if (this.lifetime !== lifetime) return null;
        if (!response.ok) throw new Error("Command rejected");
        result = response.value;
      }
      const directory = await readAdministration();
      if (!directory.ok) throw new Error("Directory unavailable");
      if (this.lifetime !== lifetime) return null;
      runInAction(() => {
        this.data = directory.value;
      });
      return result;
    } catch {
      if (this.lifetime !== lifetime) return null;
      runInAction(() => {
        this.error = command && !result ? "command" : "read";
      });
      return result;
    } finally {
      if (this.lifetime === lifetime)
        runInAction(() => {
          this.busy = false;
        });
    }
  }
}
