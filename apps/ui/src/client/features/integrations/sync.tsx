"use client";
import { useState } from "react";
import { Mapping, RuleBuilder, useFieldLabels } from "@/client/features/employees";
import { Button } from "@/components/ui/button";
import { useMessageText, useUiText } from "@/i18n/use-ui-text";
import { matchFields } from "@/lib/modules/employees";
import type { Plan, Review, Setup, Source } from "@/lib/modules/integrations";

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
              <div className="max-h-80 divide-y overflow-y-auto rounded-xl border">
                {visible.slice(0, limit).map((r) => (
                  <div className="space-y-1 p-3 wrap-anywhere" key={r.key}>
                    <div className="flex flex-wrap justify-between gap-2">
                      <strong>{r.name}</strong>
                      <span className={r.status === "skipped" ? "text-destructive" : "text-signal"}>
                        {r.issue
                          ? message(r.issue)
                          : t(
                              r.status === "create"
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
                disabled={review.skipped === review.rows.length}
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
