"use client";

import { useCallback, useEffect, useState } from "react";
import { HiOutlineArrowPath, HiOutlineCircleStack, HiOutlinePlus } from "react-icons/hi2";
import { useAppLocale } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type UiTextKey, useUiText } from "@/i18n/use-ui-text";
import {
  intervals,
  profiles,
  type Settings,
  type Source,
  simulation,
} from "@/lib/modules/integrations";

import { Sync } from "./sync";

const labels: Record<Settings["profile"], UiTextKey> = {
  auto: "Detect automatically",
  zup: "1C Payroll and HR",
  erp: "1C ERP",
  accounting: "1C Accounting",
};
const selectStyle = "block h-10 w-full rounded-lg border border-input bg-background px-3 text-sm";
const empty: Settings = { name: "", profile: "auto", minutes: 15, user: "", url: "" };
const path = "/api/admin/integrations";
type Edit = { source: Source | null; settings: Settings };

export function Integrations({ token }: { token: string | null }) {
  const t = useUiText();
  const { locale } = useAppLocale();
  const [data, setData] = useState<Source[] | null>(null);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [remove, setRemove] = useState("");
  const reload = useCallback(
    async (command?: unknown, signal?: AbortSignal) => {
      setPending(true);
      setError(false);
      try {
        const response = await fetch(
          path,
          command === undefined
            ? { signal: signal ?? null, cache: "no-store" }
            : {
                method: "POST",
                headers: { "Content-Type": "application/json", "X-Org-Tools-CSRF": token ?? "" },
                body: JSON.stringify(command),
              },
        );
        if (!response.ok) throw new Error();
        const items = await response.json();
        if (!signal?.aborted) {
          setData(items);
          setEdit(null);
          setRemove("");
        }
      } catch {
        if (!signal?.aborted) setError(true);
      } finally {
        if (!signal?.aborted) setPending(false);
      }
    },
    [token],
  );
  useEffect(() => {
    const controller = new AbortController();
    void reload(undefined, controller.signal);
    return () => controller.abort();
  }, [reload]);
  const describe = (item: Source["history"][number]) => {
    switch (item.event) {
      case "paused":
        return t("Paused");
      case "synced":
        return (
          t("Changed {count} · Skipped {skipped}", {
            count: item.count ?? 0,
            skipped: item.skipped ?? 0,
          }) +
          (item.dismissals ? " · " + t("Final exits {count}", { count: item.dismissals }) : "") +
          (item.teamCount ? " · " + t("Team changes {count}", { count: item.teamCount }) : "") +
          (item.held
            ? " · " + t("Team sync held. Check skipped rows, parents, managers and local edits.")
            : "")
        );
      case "error":
        return t("Review failed. Refresh the source and check the rules.");
      case "saved":
        return t("Save source");
      case "checked":
        return [
          t("Connected · {count} collections", { count: item.count ?? 0 }),
          item.capability &&
            t(
              item.capability === "directory"
                ? "Directory only"
                : item.capability === "history"
                  ? "Employment history available"
                  : "Unsupported employee schema",
            ),
        ]
          .filter(Boolean)
          .join(" · ");
      case "blocked":
        return t("Allow this URL in ORG_TOOLS_1C_ROOTS first.");
      case "failed":
        return t("Connection failed. Check the address, credentials and OData permissions.");
    }
  };
  const interval = (minutes: number) =>
    minutes ? t("Every {count} min", { count: minutes }) : t("Manual only");
  const change = (patch: Partial<Settings>) => {
    if (edit) setEdit({ ...edit, settings: { ...edit.settings, ...patch } });
  };
  const local = edit && simulation(edit.settings.url);
  return (
    <div className="mx-auto max-w-5xl space-y-4" aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="me-auto text-lg font-semibold">{t("Employee sources")}</h2>
        {!edit && (
          <>
            <Button
              variant="outline"
              aria-label={t("Retry")}
              disabled={pending}
              onClick={() => void reload()}
            >
              <HiOutlineArrowPath />
            </Button>
            <Button
              disabled={pending || !data || data.length >= 20}
              onClick={() => setEdit({ source: null, settings: empty })}
            >
              <HiOutlinePlus />
              {t("Add source")}
            </Button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t("The action could not be completed.")}
        </p>
      )}
      {edit ? (
        <form
          className="rounded-xl border p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void reload({
              type: "save",
              id: edit.source?.id ?? null,
              revision: edit.source?.revision ?? null,
              settings: edit.settings,
              password: new FormData(e.currentTarget).get("password") ?? "",
            });
          }}
        >
          <fieldset
            disabled={pending}
            className="grid gap-4 text-sm md:grid-cols-2 [&_label]:space-y-1.5"
          >
            <legend className="mb-4 text-muted-foreground">
              {t(
                "Use a read-only service account. Scheduling stays paused until the first review.",
              )}
            </legend>
            <label htmlFor="hr-Name">
              {t("Name")}
              <Input
                id="hr-Name"
                required
                maxLength={80}
                value={edit.settings.name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            <label>
              {t("1C configuration")}
              <select
                className={selectStyle}
                value={edit.settings.profile}
                onChange={(e) => change({ profile: e.target.value as Settings["profile"] })}
              >
                {profiles.map((p) => (
                  <option value={p} key={p}>
                    {t(labels[p])}
                  </option>
                ))}
              </select>
            </label>
            <label className="md:col-span-2" htmlFor="hr-OData">
              {t("OData service URL")}
              <Input
                id="hr-OData"
                type="url"
                dir="ltr"
                placeholder="https://hr.example.test/base/odata/standard.odata"
                maxLength={512}
                required
                readOnly={!!edit.source}
                value={edit.settings.url}
                onChange={(e) =>
                  change({
                    url: e.target.value,
                    ...(simulation(e.target.value) ? { user: "" } : {}),
                  })
                }
              />
            </label>
            {!local && (
              <>
                <label htmlFor="hr-Username">
                  {t("Username")}
                  <Input
                    id="hr-Username"
                    required
                    autoComplete="off"
                    maxLength={160}
                    readOnly={!!edit.source}
                    value={edit.settings.user}
                    onChange={(e) => change({ user: e.target.value })}
                  />
                </label>
                <label htmlFor="hr-Password">
                  {t("Password")}
                  <Input
                    id="hr-Password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    maxLength={1024}
                    required={!edit.source}
                    placeholder={edit.source ? t("Leave blank to keep the current password.") : ""}
                  />
                </label>
              </>
            )}
            <label>
              {t("Sync interval")}
              <select
                className={selectStyle}
                value={edit.settings.minutes}
                onChange={(e) => change({ minutes: Number(e.target.value) })}
              >
                {intervals.map((i) => (
                  <option value={i} key={i}>
                    {interval(i)}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEdit(null);
                  setError(false);
                }}
              >
                {t("Cancel")}
              </Button>
              <Button type="submit">{t("Save source")}</Button>
            </div>
          </fieldset>
        </form>
      ) : (
        <>
          {data?.length === 0 && (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              <HiOutlineCircleStack className="size-8 text-signal" />
              <strong>
                1C · {t("1C Payroll and HR")} · {t("1C ERP")} · {t("1C Accounting")}
              </strong>
              {t(
                "Use a read-only service account. Scheduling stays paused until the first review.",
              )}
            </div>
          )}
          {data?.map((source) => (
            <section key={source.id} className="space-y-3 rounded-xl border p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-lg bg-accent p-3 font-bold text-signal">1C</span>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-semibold">{source.settings.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    {t(labels[source.settings.profile])} · {interval(source.settings.minutes)}
                  </p>
                </div>
                <span className="rounded-full bg-muted px-3 py-1 text-xs">
                  {source.enabled ? t("Active") : t("Paused")}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pending}
                  onClick={() =>
                    void reload({ type: "check", id: source.id, revision: source.revision })
                  }
                >
                  {t("Check connection")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={() => setEdit({ source, settings: source.settings })}
                >
                  {t("Edit")}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => setRemove(source.id)}
                >
                  {t("Delete")}
                </Button>
              </div>
              {remove === source.id && (
                <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
                  {t("Remove this connection? Employee cards will be kept.")}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => setRemove("")}
                  >
                    {t("Cancel")}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={pending}
                    onClick={() =>
                      void reload({ type: "remove", id: source.id, revision: source.revision })
                    }
                  >
                    {t("Remove source")}
                  </Button>
                </div>
              )}
              {source.history[0] && source.history[0].event !== "saved" && (
                <p role="status" className="text-sm">
                  {describe(source.history[0])}
                </p>
              )}
              <Sync
                key={source.revision}
                source={source}
                token={token}
                busy={pending}
                reload={reload}
              />
              <details className="border-t pt-3 text-sm">
                <summary className="cursor-pointer text-muted-foreground">
                  {t("Activity log")}
                </summary>
                {source.history.map((item) => (
                  <div className="flex justify-between gap-3 py-1" key={item.at}>
                    <span>{describe(item)}</span>
                    <time dateTime={item.at}>{new Date(item.at).toLocaleString(locale)}</time>
                  </div>
                ))}
              </details>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
