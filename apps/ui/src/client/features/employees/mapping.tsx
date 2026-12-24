import type { CustomEmployeeFieldDefinition } from "@org-tools/types";
import { useState } from "react";
import {
  HiOutlineArrowsRightLeft,
  HiOutlineCheckCircle,
  HiOutlineChevronDown,
  HiOutlineCodeBracket,
  HiOutlineLockClosed,
  HiOutlineMagnifyingGlass,
} from "react-icons/hi2";
import { useUiText } from "@/i18n/use-ui-text";
import { employeeImportLabels, type ImportSource } from "@/lib/modules/employees";
import { cn } from "@/lib/utils";

export function useFieldLabels(definitions: CustomEmployeeFieldDefinition[]) {
  const t = useUiText();
  const fields = new Map(
    Object.entries(employeeImportLabels).map(([key, label]) => [key, t(label)]),
  );
  for (const field of definitions) if (field.kind !== "template") fields.set(field.id, field.name);
  return fields;
}

function example(value: unknown) {
  if (value == null || value === "") return "—";
  if (Array.isArray(value))
    return (
      value
        .slice(0, 3)
        .map((item) => (typeof item === "object" ? "{…}" : String(item).slice(0, 40)))
        .join(", ") || "[]"
    );
  if (typeof value === "object") return "{…}";
  if (typeof value === "string" && value.startsWith("data:image/")) return "…";
  return String(value).slice(0, 100);
}

export function Mapping({
  source,
  sourceHeading,
  labels,
  definitions,
  mapping,
  onChange,
}: {
  source: ImportSource;
  sourceHeading?: string;
  labels: Map<string, string>;
  definitions: CustomEmployeeFieldDefinition[];
  mapping: Map<string, string>;
  onChange: (next: Map<string, string>) => void;
}) {
  const t = useUiText();
  const [custom, setCustom] = useState(false);
  const [search, setSearch] = useState("");
  const byField = new Map([...mapping].map(([key, id]) => [id, key]));
  const standard = Object.keys(employeeImportLabels);
  const showCustom = custom && definitions.length > 0;
  const rows = showCustom
    ? definitions
    : standard.map((id) => ({
        id,
        name: labels.get(id) ?? id,
        key: id,
        kind: "standard" as const,
      }));
  const query = rows.length > 10 ? search.trim().toLowerCase() : "";
  const visible = rows.filter((field) =>
    [field.name, field.key].some((value) => value.toLowerCase().includes(query)),
  );
  const tabs = definitions.length ? [standard, definitions.map((field) => field.id)] : [];
  return (
    <section className="min-w-0 overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center gap-2 p-4 pb-3">
        <HiOutlineArrowsRightLeft className="size-5 text-signal" aria-hidden="true" />
        <h3 className="font-semibold">{t("Match fields")}</h3>
        <span className="ms-auto rounded-md bg-accent px-2 py-1 text-xs font-medium text-accent-foreground">
          {t("{matched} of {total} keys mapped", {
            matched: mapping.size,
            total: source.keys.length,
          })}
        </span>
      </div>
      {tabs.length > 0 && (
        <div className="mx-4 mb-3 flex gap-1 rounded-lg bg-muted p-1">
          {tabs.map((ids, i) => {
            const active = showCustom === (i === 1);
            const label = i === 1 ? t("Custom fields") : t("Built-in fields");
            return (
              <button
                key={label}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setCustom(i === 1);
                  setSearch("");
                }}
                className={cn(
                  "flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md px-1 py-1.5 text-xs font-medium focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
                <span className="text-xs tabular-nums text-muted-foreground">{ids.length}</span>
              </button>
            );
          })}
        </div>
      )}
      {rows.length > 10 && (
        <label className="mx-4 mb-2 flex items-center gap-2 rounded-lg border px-2 focus-within:ring-2 focus-within:ring-ring">
          <HiOutlineMagnifyingGlass className="size-4 text-muted-foreground" />
          <input
            type="search"
            aria-label={t("Search")}
            placeholder={t("Search")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-8 min-w-0 flex-1 bg-transparent outline-none"
          />
        </label>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-3 border-y bg-muted/30 px-4 py-2 text-xs font-medium text-muted-foreground">
        <span>{t("Employee field")}</span>
        <span>{sourceHeading ?? t("JSON key")}</span>
      </div>
      <div
        key={showCustom ? "custom" : "standard"}
        className="max-h-64 divide-y overflow-y-auto"
        data-demo-id="import-fields"
      >
        {!visible.length && (
          <div className="p-4 text-sm text-muted-foreground">{t("No fields found")}</div>
        )}
        {visible.map((field) => {
          const key = byField.get(field.id);
          const mapped = key !== undefined;
          const computed = field.kind === "template";
          const required = field.kind !== "standard" && !computed && field.required;
          const Icon = computed
            ? HiOutlineLockClosed
            : mapped
              ? HiOutlineCheckCircle
              : HiOutlineCodeBracket;
          return (
            <div
              key={field.id}
              className="grid min-h-14 grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] items-center gap-3 px-4 py-2 hover:bg-muted/25"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Icon
                  className={cn(
                    "hidden size-4 shrink-0 sm:block",
                    mapped ? "text-signal" : "text-muted-foreground",
                  )}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="wrap-anywhere text-sm font-medium">
                    {field.name}
                    {required && (
                      <span className="ms-1 text-signal" title={t("Required")}>
                        *
                      </span>
                    )}
                  </div>
                  {field.kind !== "standard" && (
                    <div
                      className="truncate font-mono text-xs text-muted-foreground"
                      title={field.key}
                    >
                      {field.key}
                    </div>
                  )}
                </div>
              </div>
              {computed ? (
                <span className="text-xs text-muted-foreground">
                  {t("Calculated automatically")}
                </span>
              ) : (
                <div className="min-w-0">
                  <div className="relative">
                    <select
                      aria-label={t("JSON key for {field}", { field: field.name })}
                      value={mapped ? source.keys.indexOf(key) : ""}
                      className={cn(
                        "h-8 w-full cursor-pointer appearance-none truncate rounded-lg border bg-background pe-7 ps-2.5 text-sm outline-none hover:border-signal/50 focus-visible:ring-2 focus-visible:ring-ring",
                        mapped ? "border-signal/30 font-mono text-xs" : "text-muted-foreground",
                      )}
                      onChange={(event) => {
                        const next = new Map(mapping);
                        if (mapped) next.delete(key);
                        const index = event.currentTarget.value;
                        const selected = index === "" ? undefined : source.keys[Number(index)];
                        if (selected !== undefined) next.set(selected, field.id);
                        onChange(next);
                      }}
                    >
                      <option value="">{t("Skip")}</option>
                      {source.keys.map((name, i) => (
                        <option key={name} value={i} disabled={mapping.has(name) && key !== name}>
                          {name || '""'}
                        </option>
                      ))}
                    </select>
                    <HiOutlineChevronDown
                      aria-hidden="true"
                      className="pointer-events-none absolute end-2 top-2 size-4 text-muted-foreground"
                    />
                  </div>
                  {mapped && (
                    <bdi className="mt-1 block truncate px-1 text-xs text-muted-foreground">
                      {example(source.examples.get(key))}
                    </bdi>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
