import type { EmployeeImportCommand } from "@org-tools/types";
import { Fragment, useState } from "react";
import {
  HiOutlineAdjustmentsHorizontal,
  HiOutlineChevronDown,
  HiOutlinePlus,
  HiOutlineXMark,
} from "react-icons/hi2";
import { Checkbox } from "@/components/ui/checkbox";
import { useUiText } from "@/i18n/use-ui-text";
import { maxMatchFields, maxMatchGroups } from "@/lib/modules/employees";
import { cn } from "@/lib/utils";

type Rules = EmployeeImportCommand["rules"];
const presets = new Map<string, string[][]>([
  ["email", [["email"]]],
  ["phone", [["phone"]]],
  ["username", [["username"]]],
  ["name", [["firstName", "lastName"]]],
  ["contact", [["email"], ["phone"]]],
]);

export const standardRules: Rules = { phone: false, username: false, updateExisting: false };

export function RuleBuilder({
  rules,
  onRules,
  labels,
  fields,
  mapping,
}: {
  rules: Rules;
  onRules: (next: Rules) => void;
  labels: Map<string, string>;
  fields: Set<string>;
  mapping: Map<string, string>;
}) {
  const t = useUiText();
  const [preset, setPreset] = useState("groups" in rules ? "custom" : "standard");
  const mapped = new Set(mapping.values());
  const groups = "groups" in rules ? rules.groups : [];
  const choices = [...fields].sort((a, b) => Number(mapped.has(b)) - Number(mapped.has(a)));
  const preferred =
    ["email", "username", "phone"].find((id) => mapped.has(id)) ?? choices[0] ?? "email";
  const join = (items: string[], operator: string) =>
    items.map((id) => labels.get(id)).join(` ${operator} `);
  const configure = (next: string[][]) => {
    setPreset("custom");
    onRules({ groups: next, updateExisting: rules.updateExisting });
  };
  const setGroup = (index: number, items: string[]) =>
    configure(
      groups.map((group, i) => (i === index ? items : group)).filter((group) => group.length),
    );
  const options = (exclude: string[] = []) =>
    choices
      .filter((id) => !exclude.includes(id))
      .map((id) => (
        <option key={id} value={id}>
          {labels.get(id)}
          {!mapped.has(id) ? ` · ${t("Not mapped")}` : ""}
        </option>
      ));
  const addField = (index?: number) => {
    const group = index === undefined ? [] : (groups[index] ?? []);
    const alternative = index === undefined;
    if (
      alternative
        ? groups.length >= maxMatchGroups
        : group.length >= maxMatchFields || group.length === choices.length
    )
      return null;
    return (
      <div className="relative inline-flex shrink-0 items-center gap-1 rounded-md border border-dashed border-signal/45 px-2 py-1.5 text-xs font-semibold text-signal hover:bg-accent focus-within:ring-2 focus-within:ring-ring">
        <HiOutlinePlus className="size-3.5" aria-hidden="true" />
        {alternative ? t("OR") : t("AND")}
        <select
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          value=""
          aria-label={
            index === undefined
              ? t("Add OR group")
              : t("Add AND field to group {group}", { group: index + 1 })
          }
          onChange={(event) => {
            const id = event.currentTarget.value;
            if (!id) return;
            if (index === undefined) configure([...groups, [id]]);
            else setGroup(index, [...group, id]);
          }}
        >
          <option value="" disabled>
            {t("Add field")}
          </option>
          {options(group)}
        </select>
      </div>
    );
  };
  return (
    <section className="min-w-0 rounded-xl border bg-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <HiOutlineAdjustmentsHorizontal className="size-5 text-signal" aria-hidden="true" />
        <h3 className="font-semibold">{t("Duplicate checks")}</h3>
        {preset === "standard" && (
          <button
            type="button"
            onClick={() => configure([[preferred]])}
            className="ms-auto inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-signal hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            <HiOutlinePlus className="size-3.5 shrink-0" aria-hidden="true" />
            {t("Custom rule")}
          </button>
        )}
      </div>
      <div className="relative">
        <select
          aria-label={t("Match preset")}
          value={preset}
          className="h-9 w-full cursor-pointer appearance-none truncate rounded-lg border bg-background pe-8 ps-3 text-sm font-medium outline-none hover:border-signal/50 focus-visible:ring-2 focus-visible:ring-ring"
          onChange={(event) => {
            const value = event.currentTarget.value;
            setPreset(value);
            const updateExisting = rules.updateExisting;
            if (value === "standard") onRules({ ...standardRules, updateExisting });
            else
              onRules({
                updateExisting,
                groups: presets.get(value) ?? (groups.length ? groups : [[preferred]]),
              });
          }}
        >
          <option value="standard">{t("Standard matching")}</option>
          {[...presets].map(([id, parts]) => (
            <option key={id} value={id}>
              {parts.map((group) => join(group, t("AND"))).join(` ${t("OR")} `)}
            </option>
          ))}
          <option value="custom">{t("Custom rule")}</option>
        </select>
        <HiOutlineChevronDown
          className="pointer-events-none absolute end-3 top-2.5 size-4 text-muted-foreground"
          aria-hidden="true"
        />
      </div>
      {groups.length ? (
        <>
          <div className="mt-3 grid min-w-0 gap-2" data-demo-id="import-match-groups">
            {groups.map((group, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: Fully controlled group slots may have identical field sets while editing.
              <Fragment key={i}>
                {i > 0 && (
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                    {t("OR")}
                  </div>
                )}
                <div className="flex min-w-0 flex-wrap items-center gap-1.5 rounded-lg border bg-muted/30 p-2">
                  {group.map((id, j) => (
                    <Fragment key={id}>
                      {j > 0 && (
                        <span className="text-[11px] font-semibold text-muted-foreground">
                          {t("AND")}
                        </span>
                      )}
                      <div
                        className={cn(
                          "flex min-w-0 max-w-full items-center rounded-md border bg-background text-xs shadow-sm focus-within:ring-2 focus-within:ring-ring",
                          !mapped.has(id) && "border-dashed text-muted-foreground",
                        )}
                      >
                        <div className="relative min-w-0">
                          <span
                            aria-hidden="true"
                            className="block truncate pe-6 ps-2 font-medium leading-8"
                          >
                            {labels.get(id) ?? t("Not mapped")}
                          </span>
                          <select
                            aria-label={t("Group {group}, field {field}", {
                              group: i + 1,
                              field: j + 1,
                            })}
                            value={id}
                            className="absolute inset-0 size-full cursor-pointer opacity-0"
                            title={labels.get(id)}
                            onChange={(event) =>
                              setGroup(
                                i,
                                group.map((key, k) => (j === k ? event.currentTarget.value : key)),
                              )
                            }
                          >
                            {!fields.has(id) && (
                              <option value={id} disabled>
                                {t("Not mapped")}
                              </option>
                            )}
                            {options(group.filter((other) => other !== id))}
                          </select>
                          <HiOutlineChevronDown
                            className="pointer-events-none absolute end-1.5 top-2.5 size-3"
                            aria-hidden="true"
                          />
                        </div>
                        {(groups.length > 1 || group.length > 1) && (
                          <button
                            type="button"
                            aria-label={t("Remove {field}", { field: labels.get(id) ?? id })}
                            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                            onClick={() =>
                              setGroup(
                                i,
                                group.filter((other) => other !== id),
                              )
                            }
                          >
                            <HiOutlineXMark aria-hidden="true" className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </Fragment>
                  ))}
                  {addField(i)}
                </div>
              </Fragment>
            ))}
            <div>{addField()}</div>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            {t("All fields in one group must match. One matching group is enough.")}
          </p>
          {groups.some((group) => group.some((id) => !mapped.has(id))) && (
            <p role="status" className="mt-1 text-xs font-medium">
              {t("Map missing fields to use their group.")}
            </p>
          )}
        </>
      ) : (
        <p className="mt-3 rounded-lg bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">
          {t("Matches by email or the combination of first name, last name and email.")}
        </p>
      )}
      <div className="mt-4 border-t pt-4">
        <label
          htmlFor="employee-update-existing"
          className="flex cursor-pointer items-center gap-2 font-medium"
        >
          <Checkbox
            id="employee-update-existing"
            checked={rules.updateExisting}
            onCheckedChange={(checked) => onRules({ ...rules, updateExisting: checked === true })}
          />
          {t("Update existing employees")}
        </label>
        {rules.updateExisting && (
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            {t("Only nonempty mapped values change. Existing emails are preserved.")}
          </p>
        )}
      </div>
    </section>
  );
}
