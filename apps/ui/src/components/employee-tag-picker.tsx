"use client";

import { useVirtualizer } from "@tanstack/react-virtual";
import { observer } from "mobx-react-lite";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { HiOutlineMagnifyingGlass, HiOutlinePlus, HiOutlineTag } from "react-icons/hi2";
import {
  EmployeeTagDatePopover,
  EmployeeTagDateText,
} from "@/components/employee-tag-date-popover";
import { TagSurface } from "@/components/tag-surface";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAccess } from "@/components/use-access";
import { useUiText } from "@/i18n/use-ui-text";
import type { EmployeeTagTarget, EmployeeTagUpdate } from "@/lib/employee-tags";
import {
  createEmployeeTagDateUpdates,
  createEmployeeTagUpdates,
  getEmployeeTagDateSelectionState,
  getEmployeeTagLabels,
  getEmployeeTagSelectionState,
  normalizeEmployeeTags,
  toggleEmployeeTagForTargets,
} from "@/lib/employee-tags";
import { normalizeSearchValue } from "@/lib/search-index";
import { cn } from "@/lib/utils";
import { useOrgStore } from "@/stores/org-store-context";

const TAG_OPTION_HEIGHT = 44;

export const EmployeeTagPickerPanel = observer(function EmployeeTagPickerPanel({
  className,
  dataDemoId,
  employees,
  onApply,
  onDatePopoverOpenChange,
  tagOptions,
  autoFocus = true,
  footer,
}: {
  autoFocus?: boolean;
  className?: string;
  dataDemoId?: string;
  employees: readonly EmployeeTagTarget[];
  footer?: ReactNode | false;
  onApply: (updates: EmployeeTagUpdate[]) => void;
  onDatePopoverOpenChange?: (open: boolean) => void;
  tagOptions: readonly string[];
}) {
  const t = useUiText();
  const store = useOrgStore();
  const { can, access } = useAccess();
  const [query, setQuery] = useState("");
  const [createdOptions, setCreatedOptions] = useState<string[]>([]);
  const sessionOptions = useMemo(
    () =>
      getEmployeeTagLabels(
        normalizeEmployeeTags([
          ...store.tagDefinitions.map((tag) => tag.label),
          ...tagOptions,
          ...employees.flatMap((employee) => employee.tags),
          ...createdOptions,
        ]),
      ),
    [store.tagDefinitions, tagOptions, employees, createdOptions],
  );
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const normalizedQuery = normalizeSearchValue(query);
  const restricted =
    !!access && !access.isSuperAdmin && employees.some((e) => e.id !== "draft-employee");
  const allowedOptions = useMemo(() => {
    if (!restricted) return sessionOptions;
    const allowed = new Set(
      store.tagDefinitions
        .filter((tag) => employees.every((e) => access?.writable?.tags[e.id]?.includes(tag.id)))
        .map((tag) => tag.label),
    );
    return sessionOptions.filter((label) => allowed.has(label));
  }, [access, employees, restricted, sessionOptions, store.tagDefinitions]);
  const visibleOptions = useMemo(
    () =>
      normalizedQuery
        ? allowedOptions.filter((tag) => normalizeSearchValue(tag).includes(normalizedQuery))
        : allowedOptions,
    [normalizedQuery, allowedOptions],
  );
  const exactOption = sessionOptions.find((tag) => normalizeSearchValue(tag) === normalizedQuery);
  const canCreate = !restricted && can("tag.create") && Boolean(normalizedQuery) && !exactOption;
  const virtualizer = useVirtualizer({
    count: visibleOptions.length,
    estimateSize: () => TAG_OPTION_HEIGHT,
    getScrollElement: () => scrollRef.current,
    getItemKey: (index) => normalizeSearchValue(visibleOptions[index] ?? String(index)),
    overscan: 5,
  });
  const measurementKey = visibleOptions.join("\u0000");
  useEffect(() => {
    void measurementKey;
    virtualizer.measure();
  }, [measurementKey, virtualizer]);

  const createAndAssignTag = () => {
    const [createdTag] = normalizeEmployeeTags([query]);
    if (!createdTag) return;
    const tag = createdTag.label;

    setCreatedOptions((options) => [...options, tag]);
    onApply(
      createEmployeeTagUpdates({
        employees,
        selected: true,
        tag,
      }),
    );
    setQuery("");
  };

  return (
    <fieldset
      className={cn("grid w-[min(21rem,calc(100vw-1rem))] gap-2 p-2", className)}
      data-demo-id={dataDemoId}
      data-employee-tag-picker-panel
      onWheel={(event) => event.stopPropagation()}
    >
      <div className="relative">
        <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label={t("Search tags")}
          autoFocus={autoFocus}
          className="h-8 pl-8"
          onChange={(event) => setQuery(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || !canCreate) return;
            event.preventDefault();
            createAndAssignTag();
          }}
          placeholder={t(can("tag.create") ? "Search or create a tag" : "Search tags")}
          type="search"
          value={query}
        />
      </div>
      {canCreate && (
        <Button
          className="h-8 min-w-0 justify-start px-2 text-xs"
          data-demo-id={dataDemoId ? `${dataDemoId}-create` : undefined}
          onClick={createAndAssignTag}
          type="button"
          variant="secondary"
        >
          <HiOutlinePlus />
          <span className="truncate">{t("Create tag “{name}”", { name: query.trim() })}</span>
        </Button>
      )}
      <div
        className="h-56 overflow-auto overscroll-contain rounded-md border bg-background"
        ref={scrollRef}
      >
        {visibleOptions.length === 0 ? (
          <div className="grid h-full place-items-center px-3 text-center text-xs text-muted-foreground">
            {t("No tags found")}
          </div>
        ) : (
          <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const tag = visibleOptions[virtualRow.index];
              if (!tag) return null;

              const checked = getEmployeeTagSelectionState(employees, tag);
              const dateState = getEmployeeTagDateSelectionState(employees, tag);
              const definition = store.tagDefinitions.find(
                (candidate) => normalizeSearchValue(candidate.label) === normalizeSearchValue(tag),
              );

              return (
                <div
                  className="absolute left-0 top-0 grid min-h-11 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-2 py-1.5 text-xs transition-colors hover:bg-accent hover:text-accent-foreground active:bg-accent-strong"
                  data-employee-tag-option
                  data-state={
                    checked === "indeterminate"
                      ? "indeterminate"
                      : checked
                        ? "checked"
                        : "unchecked"
                  }
                  data-index={virtualRow.index}
                  key={virtualRow.key}
                  ref={virtualizer.measureElement}
                  style={{
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  <Checkbox
                    aria-label={tag}
                    checked={checked}
                    onCheckedChange={() => onApply(toggleEmployeeTagForTargets(employees, tag))}
                  />
                  <button
                    className="min-w-0 flex-1 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => onApply(toggleEmployeeTagForTargets(employees, tag))}
                    type="button"
                  >
                    <TagSurface color={definition?.color}>
                      <EmployeeTagDateText
                        date={checked === false ? null : dateState}
                        label={tag}
                      />
                    </TagSurface>
                  </button>
                  {checked !== false && (
                    <EmployeeTagDatePopover
                      date={dateState}
                      label={tag}
                      onChange={(date) =>
                        onApply(
                          createEmployeeTagDateUpdates({
                            date,
                            employees,
                            tag,
                          }),
                        )
                      }
                      {...(onDatePopoverOpenChange
                        ? { onOpenChange: onDatePopoverOpenChange }
                        : {})}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {footer !== false && (
        <div className="text-xs text-muted-foreground">
          {footer ??
            (employees.length > 1
              ? t("Selected Employees: {count}", { count: employees.length })
              : t("Changes apply immediately"))}
        </div>
      )}
    </fieldset>
  );
});

export function EmployeeTagPopover({
  dataDemoId = "employee-tag-picker",
  employee,
  onApply,
  tagOptions,
}: {
  dataDemoId?: string;
  employee: EmployeeTagTarget;
  onApply: (updates: EmployeeTagUpdate[]) => void;
  tagOptions: readonly string[];
}) {
  const t = useUiText();
  const [open, setOpen] = useState(false);

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <Button
          aria-label={t("Edit Employee tags")}
          className="shrink-0"
          data-demo-id={`${dataDemoId}-trigger`}
          draggable={false}
          onClick={(event) => event.stopPropagation()}
          onDragStart={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onPointerDown={(event) => event.stopPropagation()}
          size="icon"
          title={t("Edit tags")}
          type="button"
          variant="ghost"
        >
          <HiOutlineTag className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="p-0"
        data-demo-id={`${dataDemoId}-popover`}
        onEscapeKeyDown={(event) => event.stopPropagation()}
        sideOffset={6}
      >
        <EmployeeTagPickerPanel
          dataDemoId={`${dataDemoId}-panel`}
          employees={[employee]}
          onApply={onApply}
          tagOptions={tagOptions}
        />
      </PopoverContent>
    </Popover>
  );
}
