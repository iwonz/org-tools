import type {
  CustomEmployeeFieldDefinition,
  EmployeeTagAssignment,
  EmployeeTagDefinition,
} from "@org-tools/types";
import { useState } from "react";
import {
  HiOutlineArrowRight,
  HiOutlineCheck,
  HiOutlineNoSymbol,
  HiOutlinePencilSquare,
} from "react-icons/hi2";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useMessageText, useUiText } from "@/i18n/use-ui-text";
import { isSafeAvatarBase64Url } from "@/lib/employee-data";
import type { EmployeeReview } from "@/lib/modules/employees";
import { cn } from "@/lib/utils";

const pageSize = 25;
const displayText = (value: unknown) => (typeof value === "string" ? value : "");
function displayName(row: Record<string, unknown>) {
  return (
    [displayText(row.firstName), displayText(row.lastName)].join(" ").trim() ||
    displayText(row.username) ||
    displayText(row.email) ||
    displayText(row.phone) ||
    "—"
  );
}

function displayValue(
  field: string,
  value: unknown,
  definitions: CustomEmployeeFieldDefinition[],
  tags: EmployeeTagDefinition[],
) {
  if (value == null || value === "") return "—";
  if (field === "avatarBase64Url" && typeof value === "string" && isSafeAvatarBase64Url(value))
    // biome-ignore lint/performance/noImgElement: validated local data URLs need no image pipeline.
    return <img alt="" className="inline-block size-9 rounded-full object-cover" src={value} />;
  if (field === "tags")
    return (
      (value as EmployeeTagAssignment[])
        .map((tag) =>
          [tags.find((t) => t.id === tag.tagId)?.label, tag.date].filter(Boolean).join(" · "),
        )
        .join(", ") || "—"
    );
  const definition = definitions.find((d) => d.id === field);
  if (definition?.kind === "value" && definition.valueType === "option") {
    return (Array.isArray(value) ? value : [value])
      .map((id) => definition.options.find((o) => o.id === id)?.label)
      .join(", ");
  }
  if (definition?.kind === "composite" && Array.isArray(value)) {
    return value
      .map((row) =>
        definition.fields
          .filter((f) => Object.hasOwn(row, f.id))
          .map((f) => {
            const v = row[f.id];
            return `${f.name} · ${f.options.find((o) => o.id === v)?.label ?? String(v)}`;
          })
          .join(", "),
      )
      .join(" / ");
  }
  return String(value);
}

export function Preview({
  rows,
  review,
  excluded,
  onExclude,
  labels,
  definitions,
  tags,
}: {
  rows: Record<string, unknown>[];
  review: EmployeeReview[];
  excluded: Set<number>;
  onExclude: (next: Set<number>) => void;
  labels: Map<string, string>;
  definitions: CustomEmployeeFieldDefinition[];
  tags: EmployeeTagDefinition[];
}) {
  const t = useUiText();
  const describe = useMessageText();
  const [page, setPage] = useState(0);
  const pages = Math.ceil(rows.length / pageSize);
  const start = page * pageSize;
  const value = (key: string, raw: unknown) => displayValue(key, raw, definitions, tags);
  const eligible = (row: EmployeeReview) => row.status === "create" || row.status === "update";
  return (
    <section className="grid gap-2">
      <div className="flex flex-wrap items-center gap-1">
        <h3 className="me-auto font-semibold">{t("Preview")}</h3>
        <Button size="sm" variant="ghost" type="button" onClick={() => onExclude(new Set())}>
          {t("Select all")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          type="button"
          onClick={() => onExclude(new Set(rows.keys()))}
        >
          {t("Deselect all")}
        </Button>
      </div>
      <div className="divide-y overflow-hidden rounded-xl border" data-demo-id="import-preview">
        {review.slice(start, start + pageSize).map((entry, offset) => {
          const index = start + offset;
          const source = rows[index] ?? {};
          const enabled = eligible(entry);
          const checked = enabled && !excluded.has(index);
          const card =
            entry.status === "update"
              ? entry.previous
              : entry.status === "create"
                ? entry.employee
                : source;
          const name = displayName(card);
          const email = displayText(card.email);
          const status = !enabled
            ? t("Skipped")
            : !checked
              ? t("Excluded")
              : entry.status === "update"
                ? t("Will update")
                : t("Will create");
          const Icon = !checked
            ? HiOutlineNoSymbol
            : entry.status === "update"
              ? HiOutlinePencilSquare
              : HiOutlineCheck;
          const criterion =
            entry.status === "update" || entry.status === "duplicate"
              ? entry.criterion
                  .map((id) => (id === "identity" ? t("Name") : (labels.get(id) ?? id)))
                  .join(` ${t("AND")} `)
              : "";
          const reason =
            entry.status === "invalid"
              ? describe(entry.issue)
              : entry.status === "duplicate"
                ? t(
                    entry.sourceRow
                      ? "Matches row {row} · {field}"
                      : "Already in directory · {field}",
                    {
                      row: entry.sourceRow,
                      field: criterion,
                    },
                  )
                : entry.status === "update"
                  ? t("Matched by {field}", { field: criterion })
                  : null;
          return (
            <div
              key={index}
              data-row={index + 1}
              className={cn(
                "grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5 px-3 py-3 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.6fr)_auto]",
                !enabled && "bg-muted/30",
              )}
            >
              <label
                htmlFor={`employee-select-${index}`}
                className="flex h-6 items-center gap-2 text-xs tabular-nums text-muted-foreground"
              >
                <Checkbox
                  id={`employee-select-${index}`}
                  aria-label={t("Select row {row}", { row: index + 1 })}
                  disabled={!enabled}
                  checked={checked}
                  onCheckedChange={(selected) => {
                    const next = new Set(excluded);
                    if (selected === true) next.delete(index);
                    else next.add(index);
                    onExclude(next);
                  }}
                />
                {index + 1}
              </label>
              <div className="min-w-0 wrap-anywhere">
                <bdi className="block font-medium leading-6">{name}</bdi>
                {email && email !== name && (
                  <bdi className="block text-xs text-muted-foreground">{email}</bdi>
                )}
              </div>
              <div className="col-start-2 grid min-w-0 gap-1 text-xs leading-5 wrap-anywhere sm:col-start-auto">
                {reason && <span className="text-muted-foreground">{reason}</span>}
                {entry.status === "update" &&
                  entry.changes.map((change) => (
                    <div key={change.field}>
                      <span className="me-2 font-medium">{labels.get(change.field)}</span>
                      <bdi className="text-muted-foreground line-through">
                        {value(change.field, change.before)}
                      </bdi>
                      <HiOutlineArrowRight
                        className="mx-1 inline size-3 rtl:rotate-180"
                        aria-hidden="true"
                      />
                      <bdi className="font-medium text-signal">
                        {value(change.field, change.after)}
                      </bdi>
                    </div>
                  ))}
                {entry.status === "create" &&
                  Object.keys(source)
                    .filter((key) => !["firstName", "lastName", "email"].includes(key))
                    .map((key) => {
                      const { employee } = entry;
                      const raw = Object.hasOwn(employee, key)
                        ? employee[key as keyof typeof employee]
                        : employee.customFieldValues[key];
                      if (raw == null || (Array.isArray(raw) && !raw.length)) return null;
                      return (
                        <div key={key}>
                          <span className="me-2 text-muted-foreground">{labels.get(key)}</span>
                          <bdi>{value(key, raw)}</bdi>
                        </div>
                      );
                    })}
              </div>
              <span
                className={cn(
                  "col-start-2 inline-flex w-fit items-center gap-1 rounded-md px-2 py-1 text-xs font-medium sm:col-start-auto",
                  checked ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-3.5" />
                {status}
              </span>
            </div>
          );
        })}
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button size="sm" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>
            {t("Previous")}
          </Button>
          <span dir="ltr">
            {page + 1} / {pages}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page + 1 >= pages}
            onClick={() => setPage(page + 1)}
          >
            {t("Next")}
          </Button>
        </div>
      )}
    </section>
  );
}
