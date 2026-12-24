"use client";

import type { AdminData, AuditEvent, AuditPage } from "@org-tools/types";
import { useEffect, useMemo, useState } from "react";
import {
  HiOutlineArrowPath,
  HiOutlineCheckCircle,
  HiOutlineChevronDown,
  HiOutlineExclamationCircle,
  HiOutlineMagnifyingGlass,
  HiOutlineNoSymbol,
  HiOutlineUser,
} from "react-icons/hi2";
import { resourceLabel } from "@/components/admin-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type UiTextKey, useAppFormatter, useUiText } from "@/i18n/use-ui-text";
import { cn } from "@/lib/utils";

const actions = new Map<string, UiTextKey>([
  ["download.request", "Download data"],
  ["image.request", "Export image"],
  ["auth.login", "Sign in"],
  ["auth.logout", "Log out"],
  ["auth.factor.challenge", "Two-step verification"],
  ["auth.factor.verify", "Authenticator code"],
  ["auth.factor.recover", "Use a recovery code"],
  ["auth.factor.generate", "Generate new recovery codes"],
  ["auth.factor.start", "Set up authenticator"],
  ["auth.factor.confirm", "Confirm authenticator"],
  ["auth.factor.cancel", "Cancel two-step verification"],
  ["auth.factor.remove", "Remove authenticator"],
  ["policy.factor.enable", "Require codes for all Super Administrators"],
  ["policy.factor.disable", "Stop requiring codes"],
  ["auth.super-admin.recovery", "Reset password"],
  ["assignments.update", "Membership change"],
  ["auth.setup", "Create Super Administrator"],
  ["auth.password.set", "Set password"],
  ["auth.password.change", "Change password"],
  ["oidc.login", "OIDC sign-in"],
  ["oidc.connect", "Link provider"],
  ["oidc.disconnect", "Unlink provider"],
  ["organization.replace", "Organization update"],
  ["policy.update", "Policy update"],
  ["role.create", "Role creation"],
  ["role.update", "Role update"],
  ["role.delete", "Role deletion"],
  ["user.create", "Create user"],
  ["user.access.update", "User access update"],
  ["user.active.update", "Account status update"],
  ["user.password.reset", "Reset password"],
  ["user.email.update", "Update email"],
  ["user.sessions.revoke", "Revoke sessions"],
  ["registration.policy", "Registration settings"],
  ["registration.request", "Registration request"],
  ["registration.approve", "Registration approval"],
  ["registration.reject", "Registration rejection"],
  ["registration.activate", "Account activation"],
  ["integration.hire", "Hiring"],
  ["integration.transfer", "Job change"],
  ["integration.termination", "Last employment ended"],
  ["integration.return", "Return to work"],
  ["integration.sync", "Sync employees"],
  ["integration.pause", "Pause sync"],
  ["integration.check", "Check connection"],
  ["integration.save", "Save source"],
  ["integration.remove", "Remove source"],
  ["provider.save", "Save provider"],
  ["provider.delete", "Delete provider"],
  ["backup.create", "Create Backup"],
  ["backup.restore", "Restore Backup"],
  ["editor.image_export.project_as", "Image export as another user"],
  ["api.get./api/admin", "Administration"],
  ["api.get./api/admin/audit", "Audit"],
  ["api.post./api/admin", "Administration update"],
  ["api.post./api/commands", "Organization request"],
]);
const resources = [
  ["employee", "Employee"],
  ["field", "Employee fields"],
  ["tag", "Tags"],
  ["view", "Views"],
  ["unit", "Unit"],
  ["slot", "Staffing slot"],
] as const;
function actionLabels(t: ReturnType<typeof useUiText>) {
  const labels = new Map(Array.from(actions, ([key, label]) => [key, t(label)]));
  for (const [kind, resource] of resources)
    for (const [verb, label] of [
      ["create", "Create"],
      ["update", "Edit"],
      ["delete", "Delete"],
    ] as const)
      labels.set(kind + "." + verb, t(resource) + " · " + t(label));
  return labels;
}
const outcomes = {
  succeeded: ["Succeeded", HiOutlineCheckCircle],
  allowed: ["Allowed", HiOutlineCheckCircle],
  denied: ["Denied", HiOutlineNoSymbol],
  failed: ["Failed", HiOutlineExclamationCircle],
} as const;
const defaults = { actor: "", result: "", action: "", date: "", q: "" };

function Filter({
  label,
  placeholder,
  options,
  value,
  change,
}: {
  label: string;
  placeholder: string;
  options: [string, string][];
  value: string;
  change: (value: string) => void;
}) {
  return (
    <Select value={value || "all"} onValueChange={(next) => change(next === "all" ? "" : next)}>
      <SelectTrigger aria-label={label} className="min-w-0 [&>span]:truncate">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{placeholder}</SelectItem>
        {options.map(([id, name]) => (
          <SelectItem key={id} value={id}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Activity({
  event,
  identity,
  target,
}: {
  event: AuditEvent;
  identity: { email: string; name: string } | undefined;
  target: string;
}) {
  const t = useUiText();
  const format = useAppFormatter();
  const [result, Icon] = outcomes[event.result];
  const success = event.result === "succeeded" || event.result === "allowed";
  const actor =
    event.actorAccountId ??
    (event.action === "auth.super-admin.recovery"
      ? t("Local operator")
      : t("Account not recorded"));
  const who = identity?.name || identity?.email || actor;
  const action = actionLabels(t).get(event.action);
  const attemptedLogin = !success && event.action === "auth.login" && !!event.actorAccountId;
  return (
    <details className="group border-t first:border-0">
      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 px-3 py-3 text-sm hover:bg-muted/40 group-open:bg-muted/40 md:grid-cols-[5.5rem_minmax(0,1fr)_minmax(0,1.2fr)_8rem_auto] md:px-5 [&::-webkit-details-marker]:hidden">
        <time
          dateTime={event.createdAt}
          className="col-start-1 row-start-2 text-xs tabular-nums text-muted-foreground md:row-start-1"
        >
          {format.dateTime(new Date(event.createdAt), { timeStyle: "medium", hour12: false })}
        </time>
        <span className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="hidden size-9 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-foreground sm:grid"
          >
            {identity ? Array.from(who)[0]?.toUpperCase() : <HiOutlineUser className="size-4" />}
          </span>
          <span className="min-w-0">
            <bdi className="block truncate font-medium" title={who}>
              {who}
            </bdi>
            {identity?.name && (
              <bdi className="block truncate text-xs text-muted-foreground">{identity.email}</bdi>
            )}
          </span>
        </span>
        <span className="col-span-full row-start-3 min-w-0 md:col-span-1 md:row-start-auto">
          <span className="block truncate font-medium">
            {attemptedLogin ? t("Sign-in attempt") : (action ?? event.action)}
          </span>
          {target && <bdi className="block truncate text-xs text-muted-foreground">{target}</bdi>}
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 justify-self-start rounded-full px-2.5 py-1 text-xs font-medium",
            success ? "bg-signal/10 text-signal" : "bg-destructive/10 text-destructive",
          )}
        >
          <Icon className="size-4" />
          {t(result)}
        </span>
        <HiOutlineChevronDown className="size-4 text-muted-foreground group-open:rotate-180" />
      </summary>
      <dl className="grid gap-2 border-t bg-muted/20 p-4 text-xs md:grid-cols-[auto_minmax(0,1fr)] md:gap-x-6">
        {[
          [t(attemptedLogin ? "Attempted account" : "Actor"), actor],
          [t("Action"), event.action],
          [t("Targets"), event.targetIds.join(", ")],
          [t("Correlation ID"), event.correlationId],
        ].map(([label, value]) =>
          value ? (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="break-all font-mono">
                <bdi>{value}</bdi>
              </dd>
            </div>
          ) : null,
        )}
      </dl>
    </details>
  );
}

export function AuditLog({ data }: { data: AdminData }) {
  const t = useUiText();
  const format = useAppFormatter();
  const [filters, setFilters] = useState(defaults);
  const [pages, setPages] = useState<string[]>([]);
  const [page, setPage] = useState<AuditPage | null>(null);
  const [error, setError] = useState(false);

  const update = (patch: Partial<typeof defaults>) => {
    setFilters({ ...filters, ...patch });
    setPages([]);
  };
  const identities = useMemo(() => {
    const names = new Map(data.employees.map((e) => [e.id, e.label]));
    return new Map(
      data.accounts.map((a) => {
        const label = a.employee_id ? names.get(a.employee_id) : undefined;
        return [a.id, { email: a.email, name: label && label !== a.employee_id ? label : "" }];
      }),
    );
  }, [data]);
  const targets = useMemo(
    () =>
      new Map([
        ...data.employees.map((e) => [e.id, e.label] as const),
        ...data.roles.map(
          (r) =>
            [r.id, t(r.system_key === "superAdmin" ? "Super Administrator" : "Employee")] as const,
        ),
        ...data.resources.map((r) => [r.id, resourceLabel(r, t)] as const),
        ...data.accounts.map((a) => [a.id, a.email] as const),
      ]),
    [data, t],
  );

  const before = pages.at(-1) ?? "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, before }))
    if (value.trim()) params.set(key, value.trim());
  const url = "/api/admin?section=audit" + (params.size ? "&" + params.toString() : "");
  const [attempt, retry] = useState(0);
  const request = useMemo(() => ({ url, attempt }), [url, attempt]);
  useEffect(() => {
    const controller = new AbortController();
    setPage(null);
    setError(false);
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetch(request.url, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) throw new Error();
          const value = (await response.json()) as AuditPage;
          if (!Array.isArray(value.events)) throw new Error();
          if (!controller.signal.aborted) setPage(value);
        } catch {
          if (!controller.signal.aborted) setError(true);
        }
      },
      filters.q ? 240 : 0,
    );
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [request, filters.q]);

  const groups = new Map<string, AuditEvent[]>();
  for (const event of page?.events ?? []) {
    const date = event.createdAt.slice(0, 10);
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date)?.push(event);
  }
  return (
    <div className="grid min-w-0 gap-5">
      <div className="grid min-w-0 gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(12rem,1.4fr)_minmax(8rem,1fr)_minmax(8rem,1fr)_minmax(8rem,0.75fr)_10rem_auto]">
        <div className="relative min-w-0">
          <HiOutlineMagnifyingGlass className="absolute start-3 top-3 size-4 text-muted-foreground" />
          <Input
            className="ps-9"
            type="search"
            aria-label={t("Search audit log")}
            placeholder={t("Email, action or ID")}
            maxLength={128}
            value={filters.q}
            onChange={(event) => update({ q: event.target.value })}
          />
        </div>
        <Filter
          label={t("Actor")}
          placeholder={t("All accounts")}
          value={filters.actor}
          options={[
            ["unknown", t("Account not recorded")],
            ...Array.from(identities, ([id, a]): [string, string] => [
              id,
              a.name ? a.name + " · " + a.email : a.email,
            ]),
          ]}
          change={(actor) => update({ actor })}
        />
        <Filter
          label={t("Action")}
          placeholder={t("All actions")}
          value={filters.action}
          options={Array.from(actionLabels(t))}
          change={(action) => update({ action })}
        />
        <Filter
          label={t("Result")}
          placeholder={t("All results")}
          value={filters.result}
          options={Object.entries(outcomes).map(([id, [key]]) => [id, t(key)])}
          change={(result) => update({ result })}
        />
        <Input
          type="date"
          aria-label={t("Date") + " (UTC)"}
          title={t("Date") + " (UTC)"}
          value={filters.date}
          onChange={(event) => update({ date: event.target.value })}
        />
        <Button
          variant="ghost"
          onClick={() => {
            update(defaults);
            retry((value) => value + 1);
          }}
        >
          <HiOutlineArrowPath />
          {t("Reset")}
        </Button>
      </div>
      {error ? (
        <div role="alert" className="flex items-center gap-3 text-sm">
          {t("Could not load activity.")}
          <Button variant="secondary" onClick={() => retry((value) => value + 1)}>
            {t("Retry")}
          </Button>
        </div>
      ) : !page ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("Loading")}
        </p>
      ) : !page.events.length ? (
        <p
          role="status"
          className="rounded-xl border border-dashed p-12 text-center text-sm text-muted-foreground"
        >
          {t("No matching events")}
        </p>
      ) : null}
      {Array.from(groups, ([day, events]) => (
        <section key={day} className="grid min-w-0 gap-2">
          <h2 className="text-sm font-semibold">
            {format.dateTime(new Date(day), { dateStyle: "long" })}{" "}
            <span className="ms-1 text-xs font-normal text-muted-foreground">UTC</span>
          </h2>
          <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
            {events.map((event) => (
              <Activity
                key={event.id}
                event={event}
                identity={identities.get(event.actorAccountId ?? "")}
                target={event.targetIds
                  .filter((id) => id !== event.actorAccountId || event.action !== "auth.login")
                  .map((id) => targets.get(id))
                  .filter(Boolean)
                  .join(" · ")}
              />
            ))}
          </div>
        </section>
      ))}
      {page && (pages.length > 0 || page.next) && (
        <div className="flex items-center justify-end gap-3">
          <Button
            variant="secondary"
            size="sm"
            disabled={!pages.length}
            onClick={() => setPages(pages.slice(0, -1))}
          >
            {t("Previous")}
          </Button>
          <span className="text-sm tabular-nums">{format.number(pages.length + 1)}</span>
          <Button
            variant="secondary"
            size="sm"
            disabled={!page.next}
            onClick={() => {
              if (page.next) setPages([...pages, page.next]);
            }}
          >
            {t("Next")}
          </Button>
        </div>
      )}
    </div>
  );
}
