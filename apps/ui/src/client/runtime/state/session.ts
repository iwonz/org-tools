import type {
  AuthorizedOrganizationProjection,
  OrganizationCommand,
  OrgToolsState,
  SessionBootstrap,
  TargetedCommand,
} from "@org-tools/types";
import { reaction } from "mobx";
import { hydrateAuthorizedEmployee } from "@/lib/authorized-projection-client";
import { installAuthorizedTemplateValues } from "@/lib/custom-employee-fields";
import {
  omitUnchangedAvatars,
  overlayMove,
  overlayRecord,
  overlayView,
  restoreRetainedAvatars,
  targetedCommand,
} from "@/lib/modules/state";
import { createBlankOrgToolsState, parseOrgToolsState } from "@/lib/org-file";
import { organizationBusinessHash, organizationBusinessJson } from "@/lib/organization-equality";
import type { OrgStore } from "@/stores/org-store";
import { SyncCoordinator } from "./coordinator";
import {
  readSessionBootstrap,
  reconcilePreferences,
  sendOrganizationCommand,
  writeAccountUi,
} from "./transport";

const hydrateState = (bootstrap: SessionBootstrap): OrgToolsState => {
  const blank = createBlankOrgToolsState(bootstrap.ui.theme, bootstrap.ui.locale);
  const projection: AuthorizedOrganizationProjection = bootstrap.projection;
  const blankSystemView = blank.organization.views.find((view) => view.kind === "system");
  if (!blankSystemView) throw new Error("Blank state is missing the system View.");
  const views = projection.views.some((view) => view.kind === "system")
    ? projection.views
    : [...projection.views, blankSystemView];
  const organization: OrgToolsState["organization"] = {
    ...projection,
    employees: projection.employees.map(hydrateAuthorizedEmployee),
    views,
  };
  try {
    return parseOrgToolsState({ organization, ui: bootstrap.ui }, "projection");
  } catch {
    const ui = {
      ...blank.ui,
      locale: bootstrap.ui.locale,
      sidebarCollapsed: bootstrap.ui.sidebarCollapsed,
      theme: bootstrap.ui.theme,
    };
    return parseOrgToolsState({ organization, ui }, "projection");
  }
};

type Hooks = {
  publish: (bootstrap: SessionBootstrap) => void;
  expired: () => void;
  present: (ui: SessionBootstrap["ui"]) => void;
  pending: (value: boolean) => void;
  error: (value: "database_unavailable" | null) => void;
};

export class StateSession {
  private active = true;
  private applying = false;
  private current: SessionBootstrap;
  private committed!: OrgToolsState["organization"];
  private readonly local = new WeakSet<SessionBootstrap>();
  private readonly sync: SyncCoordinator;
  private readonly stop: Array<() => void>;

  constructor(
    private readonly store: OrgStore,
    private readonly hooks: Hooks,
    initial: SessionBootstrap,
  ) {
    this.current = initial;
    this.install(initial);
    this.sync = new SyncCoordinator({
      document: () => this.saveDocument(),
      preferences: async () => {
        const result = await writeAccountUi(
          this.current.csrfToken,
          this.store.createDurableUiState(),
        );
        if (!result.ok) throw new Error("write_failed");
        if (this.active) this.current = { ...this.current, ui: result.value.ui };
        return result.value.eventId;
      },
      refresh: async (kind, current) => {
        const incoming =
          kind === "ui" ? await reconcilePreferences(this.current) : await readSessionBootstrap();
        if (!current() || incoming.account.id !== this.current.account.id) return;
        if (
          incoming.organizationRevision < this.current.organizationRevision ||
          incoming.securityRevision < this.current.securityRevision
        )
          return;
        if (kind === "reset" || this.newer(incoming)) {
          const next =
            kind === "organization" ? { ...incoming, ui: store.createDurableUiState() } : incoming;
          this.install(next);
          this.publish(next);
        } else if (
          kind === "ui" &&
          JSON.stringify(incoming.ui) !== JSON.stringify(store.createDurableUiState())
        ) {
          this.applying = true;
          try {
            store.applyDurableUiState(incoming.ui);
            this.current = incoming;
            hooks.present(incoming.ui);
          } finally {
            this.applying = false;
          }
        }
      },
      pending: hooks.pending,
      failed: () => hooks.error("database_unavailable"),
    });
    this.stop = [
      reaction(
        () => store.organizationChangeSequence,
        () => {
          if (!this.applying) this.sync.documentChanged();
        },
      ),
      reaction(
        () => store.uiChangeSequence,
        () => {
          if (!this.applying) this.sync.preferencesChanged();
        },
      ),
    ];
  }

  private newer(value: Pick<SessionBootstrap, "organizationRevision" | "securityRevision">) {
    return (
      value.organizationRevision > this.current.organizationRevision ||
      value.securityRevision > this.current.securityRevision
    );
  }

  private install(bootstrap: SessionBootstrap) {
    const state = hydrateState(bootstrap);
    this.applying = true;
    try {
      installAuthorizedTemplateValues(bootstrap.projection.employees);
      this.store.loadOrgToolsState(state, null, null, "projection");
      this.store.resetChangeTracking();
      this.committed = this.store.commandBaseline();
      this.current = bootstrap;
      this.hooks.present(state.ui);
      this.hooks.error(null);
    } finally {
      this.applying = false;
    }
  }

  receive(bootstrap: SessionBootstrap) {
    if (this.active && this.current !== bootstrap && !this.local.has(bootstrap))
      this.install(bootstrap);
  }

  private publish(next: SessionBootstrap) {
    this.current = next;
    this.local.add(next);
    installAuthorizedTemplateValues(next.projection.employees);
    this.hooks.publish(next);
  }

  private async saveDocument() {
    for (let attempt = 0; this.active; attempt++) {
      const baseline = this.current;
      const organization = this.store.commandBaseline();
      const committed = this.committed;
      let command: OrganizationCommand | TargetedCommand | null = targetedCommand(
        committed,
        organization,
        baseline,
      );
      if (!command) {
        if (JSON.stringify(organization) === JSON.stringify(committed)) return;
        const validated = this.store.createOrgToolsState().organization;
        const expectedOrganizationHash = baseline.access.isSuperAdmin
          ? await organizationBusinessHash(committed)
          : undefined;
        if (!this.active) return;
        const compact = omitUnchangedAvatars(validated.employees, baseline.projection.employees);
        command = {
          ...(expectedOrganizationHash ? { expectedOrganizationHash } : {}),
          expectedOrganizationRevision: baseline.organizationRevision,
          expectedSecurityRevision: baseline.securityRevision,
          organization: { ...validated, employees: compact.employees },
          ...(compact.retainedAvatarIds ? { retainedAvatarIds: compact.retainedAvatarIds } : {}),
          type: baseline.access.isSuperAdmin ? "organization.replace" : "organization.patch",
        };
      }
      const response = await sendOrganizationCommand(baseline.csrfToken, command);
      if (!this.active) return;
      if (response.ok) {
        const value = response.value;
        const projection =
          "change" in value
            ? overlayView(baseline.projection, value.change)
            : "move" in value
              ? overlayMove(baseline.projection, value.move)
              : "edit" in value
                ? overlayRecord(baseline.projection, value.edit)
                : {
                    ...value.projection,
                    employees: restoreRetainedAvatars(
                      value.projection.employees,
                      baseline.projection.employees,
                      value.retainedAvatarIds,
                    ),
                  };
        this.committed = organization;
        this.publish({
          ...baseline,
          projection,
          access: "access" in value ? value.access : baseline.access,
          organizationRevision: value.organizationRevision,
          securityRevision: value.securityRevision,
          ui: this.store.createDurableUiState(),
        });
        return;
      }
      if (response.status === 409 && attempt < 2) {
        const server = await readSessionBootstrap();
        if (!this.active) return;
        if (
          server.account.id === baseline.account.id &&
          server.securityRevision === baseline.securityRevision &&
          organizationBusinessJson(committed) ===
            organizationBusinessJson(hydrateState(server).organization)
        ) {
          this.publish({ ...server, ui: this.store.createDurableUiState() });
          continue;
        }
      }
      this.sync.refresh("organization");
      throw new Error("write_failed");
    }
  }

  connect() {
    const events = new EventSource("/api/events");
    const changed = (event: Event) => {
      try {
        const revision = JSON.parse((event as MessageEvent<string>).data);
        if (this.newer(revision)) this.sync.refresh("organization");
      } catch {
        // A later notification or reconnect reconciles an invalid marker.
      }
    };
    events.addEventListener("open", () => this.sync.refresh("ui"));
    events.addEventListener("organization", changed);
    events.addEventListener("security", changed);
    events.addEventListener("restore", () => this.sync.refresh("reset"));
    events.addEventListener("ui", (event) =>
      this.sync.uiEvent((event as MessageEvent).lastEventId),
    );
    const expired = () => {
      if (!this.active) return;
      events.close();
      this.hooks.expired();
    };
    events.addEventListener("session", expired);
    events.addEventListener("error", () => {
      if (events.readyState === EventSource.CLOSED) expired();
    });
    this.stop.push(() => events.close());
  }

  refresh() {
    this.sync.refresh("reset");
  }
  async changeLocale(locale: SessionBootstrap["ui"]["locale"]) {
    const previous = this.store.locale;
    this.store.setLocale(locale);
    const saved = await this.sync.flushPreferences();
    if (!this.active || this.store.locale !== locale) return false;
    if (!saved) {
      this.applying = true;
      try {
        this.store.setLocale(previous);
      } finally {
        this.applying = false;
      }
    }
    return saved;
  }

  dispose() {
    this.active = false;
    this.sync.dispose();
    for (const stop of this.stop) stop();
    installAuthorizedTemplateValues([]);
  }
}
