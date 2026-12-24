"use client";
import { useState } from "react";
import { Mapping, RuleBuilder, useFieldLabels } from "@/client/features/employees";
import { Button } from "@/components/ui/button";
import { useMessageText, useUiText } from "@/i18n/use-ui-text";
import { matchFields } from "@/lib/modules/employees";
import {
  type Actions,
  events,
  type Plan,
  policies,
  type Review,
  type Setup,
  type Source,
} from "@/lib/modules/integrations";

const names = {
  hire: "Hiring",
  transfer: "Job change",
  termination: "Last employment ended",
  return: "Return to work",
} as const;
const options = {
  auto: "Apply automatically",
  review: "Require review",
  ignore: "Ignore event",
} as const;
type Props = {
  source: Source;
  token: string | null;
  busy: boolean;
  reload: (command?: unknown) => Promise<void>;
};
const show = (v: unknown) =>
  v == null ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v);

export function Sync({ source, token, busy, reload }: Props) {
  const t = useUiText();
  const message = useMessageText();
  const [pending, setPending] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState(false);
  const [draft, setDraft] = useState<Setup | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [teamLimit, setTeamLimit] = useState(30);
  const [limit, setLimit] = useState(40);
  const [skips, setSkips] = useState(false);
  const fields = draft?.definitions ?? [];
  const labels = useFieldLabels(fields);
  const mapping = new Map(draft?.plan.mapping);
  const visible = review?.rows.filter((r) => !skips || r.status === "skipped") ?? [];
  const base = { id: source.id, revision: source.revision };
  const change = (partial: Partial<Plan>) => {
    if (draft) setDraft({ ...draft, plan: { ...draft.plan, ...partial } });
    setReview(null);
    setError(false);
  };
  async function run(type: "inspect" | "preview" | "apply") {
    setPending(true);
    setBlocked(false);
    setError(false);
    try {
      const result = await fetch("/api/admin/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Org-Tools-CSRF": token ?? "" },
        body: JSON.stringify({
          ...base,
          type,
          ...(type !== "inspect" ? { plan: draft?.plan } : {}),
          ...(type === "apply" ? { digest: review?.digest } : {}),
        }),
      });
      if (!result.ok) throw new Error();
      const body = await result.json();
      if (body.blocked) {
        setBlocked(true);
        setReview(null);
        return;
      }
      if (type === "inspect") setDraft(body);
      if (type === "preview") {
        setReview(body);
        setLimit(40);
        setTeamLimit(30);
        setSkips(false);
      }
      if (type === "apply") {
        setDraft(null);
        setReview(null);
        await reload();
      }
    } catch {
      setError(true);
      setReview(null);
    } finally {
      setPending(false);
    }
  }
  return (
    <fieldset disabled={busy || pending} className="min-w-0 space-y-3 text-sm">
      <div className="flex flex-wrap gap-2">
        {draft ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setDraft(null);
              setReview(null);
              setError(false);
            }}
          >
            {t("Cancel")}
          </Button>
        ) : (
          <Button size="sm" onClick={() => void run("inspect")}>
            {t("Review sync")}
          </Button>
        )}
        {source.enabled && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void reload({ ...base, type: "pause" })}
          >
            {t("Pause sync")}
          </Button>
        )}
        {pending && <span role="status">{t("Loading")}</span>}
      </div>
      {draft && (
        <>
          <div className="grid items-start gap-3 xl:grid-cols-2">
            <Mapping
              labels={labels}
              definitions={fields}
              mapping={mapping}
              sourceHeading={t("Source field")}
              source={{
                keys: draft.keys,
                examples: new Map(Object.entries(draft.sample)),
                rows: [],
              }}
              onChange={(m) => change({ mapping: [...m] })}
            />
            <RuleBuilder
              rules={draft.plan.rules}
              fields={matchFields(fields)}
              onRules={(rules) => change({ rules })}
              labels={labels}
              mapping={mapping}
            />
          </div>
          <section className="space-y-3 rounded-xl border bg-card p-4">
            <h3 className="font-semibold">{t("Employment rules")}</h3>
            <div className="grid gap-3 md:grid-cols-2">
              {events
                .filter((k) => k === "hire" || draft.plan.capability === "history")
                .map((k) => (
                  <label className="grid gap-1" key={k}>
                    {t(names[k])}
                    <select
                      className="h-9 rounded-lg border bg-background px-2"
                      value={draft.plan.actions[k]}
                      onChange={(e) =>
                        change({
                          actions: {
                            ...draft.plan.actions,
                            [k]: e.currentTarget.value as Actions[typeof k],
                          },
                        })
                      }
                    >
                      {policies.map((policy) => (
                        <option key={policy} value={policy}>
                          {t(options[policy])}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
            </div>
            {draft.plan.capability === "history" && draft.plan.actions.termination !== "ignore" && (
              <p className="text-xs text-muted-foreground">
                {t(
                  "Final exits suspend access and revoke sessions. Returns never restore access automatically.",
                )}
              </p>
            )}
          </section>
          <div className="space-y-1 rounded-xl border bg-card p-4">
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={draft.plan.syncTeams}
                disabled={!draft.structure}
                onChange={(e) => change({ syncTeams: e.currentTarget.checked })}
              />
              {t("Sync teams and managers")}
            </label>
            <p className="text-xs text-muted-foreground">
              {t(
                draft.structure
                  ? "Updates the system view and manager permissions. Manual teams and custom views are preserved."
                  : "Department data unavailable",
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" disabled={!mapping.size} onClick={() => void run("preview")}>
              {t("Preview")}
            </Button>
            {review && (
              <>
                <span>
                  {t("New {create} · Updates {update} · Skipped {skip}", {
                    create: review.created,
                    update: review.updated,
                    skip: review.skipped,
                  })}
                </span>
                {review.dismissals > 0 && (
                  <strong className="text-destructive">
                    {t("Final exits {count}", { count: review.dismissals })}
                  </strong>
                )}
                {review.skipped > 0 && (
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={skips}
                      onChange={(e) => setSkips(e.currentTarget.checked)}
                    />
                    {t("Pending review")}
                  </label>
                )}
              </>
            )}
          </div>
          {review && (
            <>
              {review.held && (
                <p role="alert" className="text-destructive">
                  {t("Team sync held. Check skipped rows, parents, managers and local edits.")}
                </p>
              )}
              {draft.plan.syncTeams && !review.held && (
                <section className="space-y-2 rounded-xl border p-3">
                  <h3 className="font-semibold">
                    {t("Team changes {count}", { count: review.teams.length })}
                  </h3>
                  <div className="max-h-72 divide-y overflow-y-auto">
                    {review.teams.slice(0, teamLimit).map((team) => (
                      <div key={team.id} className="space-y-1 py-2 text-xs wrap-anywhere">
                        <strong>
                          {team.oldName && team.name !== team.oldName ? team.oldName + " → " : ""}
                          {team.name}
                        </strong>
                        {team.override && (
                          <p className="font-semibold text-destructive">
                            {t("Replaces local team edits")}
                          </p>
                        )}
                        <div>
                          {t("Parent team")} · {team.oldParent || "—"} → {team.parent || "—"}
                        </div>
                        <div>
                          {t("Team manager")} · {team.oldLeader || "—"} → {team.leader || "—"}
                        </div>
                        {team.removed.length > 0 && (
                          <p className="text-destructive">− {team.removed.join(", ")}</p>
                        )}
                        {team.added.length > 0 && (
                          <p className="text-signal">+ {team.added.join(", ")}</p>
                        )}
                      </div>
                    ))}
                    {teamLimit < review.teams.length && (
                      <Button variant="ghost" onClick={() => setTeamLimit(teamLimit + 50)}>
                        {t("Show more")}
                      </Button>
                    )}
                  </div>
                </section>
              )}
              <div className="max-h-80 divide-y overflow-y-auto rounded-xl border">
                {visible.slice(0, limit).map((r) => (
                  <div className="space-y-1 p-3 wrap-anywhere" key={r.key}>
                    <div className="flex flex-wrap justify-between gap-2">
                      <strong>{r.name}</strong>
                      {r.transition && (
                        <span className="text-xs font-medium">
                          {t(names[r.transition])} · {t(options[draft.plan.actions[r.transition]])}
                        </span>
                      )}
                      <span className={r.status === "skipped" ? "text-destructive" : "text-signal"}>
                        {r.issue
                          ? message(r.issue)
                          : t(
                              r.transition === "termination"
                                ? "Last employment ended"
                                : r.status === "create"
                                  ? "New card"
                                  : r.status === "update"
                                    ? "Update card"
                                    : r.status === "linked"
                                      ? "Linked without changes"
                                      : "Pending review",
                            )}
                      </span>
                    </div>
                    {r.changes?.map((c) => (
                      <div key={c.field} className="grid grid-cols-3 gap-2 text-xs">
                        <span>{labels.get(c.field) ?? c.field}</span>
                        <span className="text-muted-foreground">{show(c.before)}</span>
                        <span>{show(c.after)}</span>
                      </div>
                    ))}
                  </div>
                ))}
                {limit < visible.length && (
                  <Button variant="ghost" onClick={() => setLimit(limit + 100)}>
                    {t("Show more")}
                  </Button>
                )}
              </div>
              <Button
                disabled={
                  review.held || (review.skipped === review.rows.length && !review.teams.length)
                }
                onClick={() => void run("apply")}
              >
                {t(source.settings.minutes ? "Apply and enable schedule" : "Sync employees")}
              </Button>
            </>
          )}
        </>
      )}
      {blocked && <p role="alert">{t("Allow this URL in ORG_TOOLS_1C_ROOTS first.")}</p>}
      {error && (
        <p role="alert" className="text-destructive">
          {t("Review failed. Refresh the source and check the rules.")}
        </p>
      )}
    </fieldset>
  );
}
