import type { CustomEmployeeFieldDefinition, EmployeeImportCommand } from "@org-tools/types";
import { HiOutlineArrowRight } from "react-icons/hi2";
import { Checkbox } from "@/components/ui/checkbox";
import { useUiText } from "@/i18n/use-ui-text";
import { employeeImportLabels, type ImportSource } from "@/lib/modules/employees";

export function useFieldLabels(definitions: CustomEmployeeFieldDefinition[]) {
  const t = useUiText();
  const fields = new Map(
    Object.entries(employeeImportLabels).map(([key, label]) => [key, t(label)]),
  );
  for (const field of definitions)
    if (field.kind !== "template") fields.set(field.id, field.name + (field.required ? " *" : ""));
  return fields;
}

function example(value: unknown) {
  if (value == null || value === "") return "—";
  if (typeof value === "object") return Array.isArray(value) ? "[…]" : "{…}";
  return String(value).slice(0, 100);
}

type Rules = EmployeeImportCommand["rules"];
export function Mapping({
  source,
  labels,
  mapping,
  onChange,
  rules,
  onRules,
}: {
  source: ImportSource;
  labels: Map<string, string>;
  mapping: Map<string, string>;
  onChange: (next: Map<string, string>) => void;
  rules: Rules;
  onRules: (next: Rules) => void;
}) {
  const t = useUiText();
  const used = new Set(mapping.values());
  return (
    <>
      <section>
        <h3 className="mb-2 font-semibold">{t("Match fields")}</h3>
        <div className="grid max-h-52 gap-x-5 gap-y-2 overflow-y-auto rounded-xl border bg-muted/20 p-3 lg:grid-cols-2">
          {source.keys.map((key) => {
            const value = mapping.get(key) ?? "";
            return (
              <label
                key={key}
                className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1.15fr)] items-center gap-2"
              >
                <span className="min-w-0">
                  <bdi className="block truncate font-mono text-xs font-semibold" title={key}>
                    {key || '""'}
                  </bdi>
                  <bdi className="block truncate text-xs text-muted-foreground">
                    {example(source.examples.get(key))}
                  </bdi>
                </span>
                <HiOutlineArrowRight
                  aria-hidden="true"
                  className="size-4 text-muted-foreground rtl:rotate-180"
                />
                <select
                  aria-label={t("Map {key}", { key })}
                  value={value}
                  className="h-9 w-full min-w-0 cursor-pointer truncate rounded-lg border bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring"
                  onChange={(event) => {
                    const next = new Map(mapping);
                    const target = event.currentTarget.value;
                    if (target) next.set(key, target);
                    else next.delete(key);
                    onChange(next);
                  }}
                >
                  <option value="">{t("Skip")}</option>
                  {[...labels].map(([id, label]) => (
                    <option key={id} value={id} disabled={id !== value && used.has(id)}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      </section>
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-semibold">{t("Duplicate checks")}</legend>
        <p className="text-xs text-muted-foreground">
          {t("Email and the name + email combination are always checked.")}
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {(["phone", "username", "updateExisting"] as const).map((key) => (
            <label
              key={key}
              htmlFor={`employee-rule-${key}`}
              className="flex cursor-pointer items-center gap-2"
            >
              <Checkbox
                id={`employee-rule-${key}`}
                checked={rules[key]}
                onCheckedChange={(checked) => onRules({ ...rules, [key]: checked === true })}
              />
              {t(
                key === "updateExisting" ? "Update existing employees" : employeeImportLabels[key],
              )}
            </label>
          ))}
        </div>
        {rules.updateExisting && (
          <p className="text-xs text-muted-foreground">
            {t("Only nonempty mapped values change. Existing emails are preserved.")}
          </p>
        )}
      </fieldset>
    </>
  );
}
