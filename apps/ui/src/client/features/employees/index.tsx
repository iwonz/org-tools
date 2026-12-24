"use client";

import type { EmployeeImportCommand, SessionBootstrap } from "@org-tools/types";
import { useMemo, useRef, useState } from "react";
import { HiOutlineArrowUpTray, HiOutlineCheckCircle, HiOutlineDocumentText } from "react-icons/hi2";
import { sendEmployeeImport } from "@/client/runtime/state";
import { useAuth } from "@/components/auth-context";
import { useStateRuntime } from "@/components/state-runtime-context";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { describeError, LocalizedError, uiMessage } from "@/i18n/messages";
import { useMessageText, useUiText } from "@/i18n/use-ui-text";
import { hydrateAuthorizedEmployee } from "@/lib/authorized-projection-client";
import {
  type ImportSource,
  importByteLimit,
  mapEmployeeRows,
  matchFields,
  parseEmployeeSource,
  reviewEmployees,
  suggestEmployeeFields,
} from "@/lib/modules/employees";
import { Mapping, useFieldLabels } from "./mapping";
import { Preview } from "./preview";
import { RuleBuilder, standardRules } from "./rules";

type Draft = { source: ImportSource; baseline: SessionBootstrap; mapping: Map<string, string> };

export function EmployeeImportDialog({ onClose }: { onClose: () => void }) {
  const { bootstrap } = useAuth();
  const runtime = useStateRuntime();
  const t = useUiText();
  const message = useMessageText();
  const fileInput = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [json, setJson] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [rules, setRules] = useState<EmployeeImportCommand["rules"]>(standardRules);
  const [excluded, setExcluded] = useState(new Set<number>());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ created: number; updated: number } | null>(null);
  const projection = draft?.baseline.projection;
  const labels = useFieldLabels(projection?.employeeFieldDefinitions ?? []);
  const fields = useMemo(
    () => matchFields(projection?.employeeFieldDefinitions ?? []),
    [projection],
  );
  const invalidRule =
    "groups" in rules && rules.groups.some((group) => group.some((id) => !fields.has(id)));
  const directory = useMemo(
    () =>
      projection && {
        ...projection,
        employees: projection.employees.map(hydrateAuthorizedEmployee),
      },
    [projection],
  );
  const rows = useMemo(() => (draft ? mapEmployeeRows(draft.source, draft.mapping) : []), [draft]);
  const review = useMemo(
    () => (directory && !invalidRule ? reviewEmployees(rows, directory, rules) : []),
    [rows, directory, rules, invalidRule],
  );
  const selected = useMemo(
    () =>
      rows.filter(
        (_, i) =>
          !excluded.has(i) && (review[i]?.status === "create" || review[i]?.status === "update"),
      ),
    [rows, review, excluded],
  );
  const updates = review.filter((row, i) => row.status === "update" && !excluded.has(i)).length;
  if (!bootstrap?.access.isSuperAdmin) return null;
  const stale =
    draft &&
    (draft.baseline.organizationRevision !== bootstrap.organizationRevision ||
      draft.baseline.securityRevision !== bootstrap.securityRevision);
  const load = async (file?: File) => {
    setBusy(true);
    setError("");
    try {
      if (file && file.size > importByteLimit)
        throw new LocalizedError(uiMessage("JSON exceeds 10 MiB."));
      const source = parseEmployeeSource(file ? await file.text() : json);
      setDraft({
        source,
        baseline: bootstrap,
        mapping: suggestEmployeeFields(source.keys, bootstrap.projection.employeeFieldDefinitions),
      });
      setExcluded(new Set());
      setRules(standardRules);
      if (file) setJson("");
    } catch (e) {
      setError(message(describeError(e, "Could not prepare the preview.")));
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    if (!draft || !selected.length || stale || busy || runtime.pending) return;
    setBusy(true);
    setError("");
    try {
      const response = await sendEmployeeImport(bootstrap.csrfToken, {
        type: "employee.import",
        rules,
        rows: selected,
        expectedOrganizationRevision: draft.baseline.organizationRevision,
        expectedSecurityRevision: draft.baseline.securityRevision,
      });
      if (response.ok) {
        setResult(response.value);
        setJson("");
        setDraft(null);
        runtime.retry();
      } else if (response.status === 409) {
        setError(t("The directory changed. Review the rows again."));
        runtime.retry();
      } else setError(t("Import failed. Check the data and your permissions."));
    } catch {
      setError(t("Could not confirm the import. Check the directory before retrying."));
      runtime.retry();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        data-demo-id="employee-import-dialog"
        showCloseButton={!busy}
        className={
          draft ? "flex max-h-[94dvh] max-w-5xl flex-col" : "flex max-h-[94dvh] max-w-xl flex-col"
        }
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document
            .querySelector<HTMLButtonElement>('[data-demo-id="employee-import-button"]')
            ?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("Import employees")}</DialogTitle>
          <DialogDescription>
            {result
              ? t("Import complete")
              : draft
                ? t("Choose a JSON key for each field and review the matches below.")
                : t(
                    "Choose a JSON file or paste an array of objects. Only selected rows are sent.",
                  )}
          </DialogDescription>
        </DialogHeader>
        <DialogBody ref={body} className="min-w-0 overflow-y-auto text-sm">
          {result ? (
            <div role="status" className="flex items-center gap-3 py-3 font-medium">
              <HiOutlineCheckCircle className="size-7 text-signal" />
              {t("Created {created} · Updated {updated}", result)}
            </div>
          ) : draft && projection ? (
            <fieldset className="grid min-w-0 gap-5" disabled={busy}>
              <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                <Mapping
                  source={draft.source}
                  labels={labels}
                  definitions={projection.employeeFieldDefinitions}
                  mapping={draft.mapping}
                  onChange={(mapping) => setDraft({ ...draft, mapping })}
                />
                <RuleBuilder
                  rules={rules}
                  onRules={setRules}
                  fields={fields}
                  labels={labels}
                  mapping={draft.mapping}
                />
              </div>
              {invalidRule ? (
                <p role="alert" className="text-sm text-destructive">
                  {t("A rule field is unavailable. Choose a different field.")}
                </p>
              ) : (
                <Preview
                  rows={rows}
                  review={review}
                  excluded={excluded}
                  onExclude={setExcluded}
                  labels={labels}
                  definitions={projection.employeeFieldDefinitions}
                  tags={projection.tags}
                />
              )}
            </fieldset>
          ) : (
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed bg-muted/25 p-4">
                <HiOutlineDocumentText
                  className="size-7 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="me-auto text-xs text-muted-foreground">
                  {t("Up to 10 MiB · 20,000 rows · 100 keys")}
                </span>
                <input
                  ref={fileInput}
                  hidden
                  type="file"
                  accept=".json,application/json"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void load(file);
                  }}
                />
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => fileInput.current?.click()}
                >
                  <HiOutlineArrowUpTray />
                  {t("Choose file")}
                </Button>
              </div>
              <label htmlFor="employee-import-source" className="grid gap-2 font-medium">
                {t("Paste JSON")}
                <Textarea
                  id="employee-import-source"
                  dir="ltr"
                  className="h-40 resize-y font-mono text-xs leading-5"
                  value={json}
                  disabled={busy}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder={'[\n  {"firstName": "Alex", "email": "alex@example.test"}\n]'}
                  onChange={(event) => {
                    setJson(event.target.value);
                    setError("");
                  }}
                />
              </label>
            </div>
          )}
        </DialogBody>
        {(error || stale) && (
          <p role="alert" className="px-5 pb-3 text-sm text-destructive">
            {stale ? t("The directory changed. Review the rows again.") : error}
          </p>
        )}
        <DialogFooter className="flex-row flex-wrap items-center justify-end">
          {result ? (
            <Button onClick={onClose}>{t("Close")}</Button>
          ) : (
            <>
              {draft && (
                <div className="me-auto text-xs text-muted-foreground" aria-live="polite">
                  <div className="font-semibold text-foreground">
                    {t("Selected {selected} of {total}", {
                      selected: selected.length,
                      total: rows.length,
                    })}
                  </div>
                  {t("New {create} · Updates {update} · Skipped {skip}", {
                    create: selected.length - updates,
                    update: updates,
                    skip: rows.length - selected.length,
                  })}
                </div>
              )}
              {draft && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    setDraft(null);
                    setError("");
                  }}
                >
                  {t("Change source")}
                </Button>
              )}
              <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
                {t("Cancel")}
              </Button>
              {stale ? (
                <Button
                  disabled={busy}
                  onClick={() => {
                    setDraft({
                      ...draft,
                      baseline: bootstrap,
                      mapping: new Map(
                        [...draft.mapping].filter(
                          ([, target]) =>
                            !projection?.employeeFieldDefinitions.some((f) => f.id === target) ||
                            bootstrap.projection.employeeFieldDefinitions.some(
                              (f) => f.id === target && f.kind !== "template",
                            ),
                        ),
                      ),
                    });
                    setError("");
                    body.current?.scrollTo(0, 0);
                  }}
                >
                  {t("Review again")}
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={busy || (draft ? !selected.length || runtime.pending : !json.trim())}
                  onClick={() => (draft ? void save() : void load())}
                >
                  {busy
                    ? t("Loading")
                    : draft
                      ? t("Import selected ({count})", { count: selected.length })
                      : t("Preview")}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
export { Mapping, useFieldLabels } from "./mapping";
export { RuleBuilder } from "./rules";
