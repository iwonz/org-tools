import type { Employee, OrgEditorLayoutMode, OrgEditorUnit } from "@org-tools/types";
import { type ReactNode, useEffect, useRef } from "react";
import {
  HiOutlineMagnifyingGlass,
  HiOutlineQueueList,
  HiOutlineViewColumns,
  HiOutlineXMark,
} from "react-icons/hi2";
import { EmployeeTags } from "@/components/employee-tags";
import { HighlightedText } from "@/components/highlighted-text";
import { ORG_EDITOR_TOOLBAR_BUTTON_CLASS_NAME } from "@/components/org-editor-toolbar-style";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUiText } from "@/i18n/use-ui-text";
import { getOrgEditorUnitDisplayName } from "@/lib/org-editor";
import { cn } from "@/lib/utils";

export type OrgEditorSearchResult =
  | {
      id: string;
      type: "unit";
      unit: OrgEditorUnit;
    }
  | {
      employee: Employee;
      id: string;
      type: "employee";
      unit: OrgEditorUnit;
    };

export function OrgEditorToolbarButton({
  ariaLabel,
  children,
  className,
  dataDemoId,
  disabled = false,
  onClick,
  title,
}: {
  ariaLabel?: string;
  children: ReactNode;
  className?: string;
  dataDemoId?: string;
  disabled?: boolean;
  onClick: () => void;
  title?: string;
}) {
  if (disabled) return null;

  return (
    <Button
      aria-label={ariaLabel}
      className={cn(ORG_EDITOR_TOOLBAR_BUTTON_CLASS_NAME, className)}
      data-demo-id={dataDemoId}
      disabled={disabled}
      onClick={onClick}
      size="sm"
      title={title}
      type="button"
      variant="ghost"
    >
      {children}
    </Button>
  );
}

export function OrgEditorLayoutDirection({
  layoutMode,
  onSelect,
}: {
  layoutMode: OrgEditorLayoutMode;
  onSelect: (mode: OrgEditorLayoutMode) => void;
}) {
  const t = useUiText();
  return (
    <fieldset
      aria-label={t("Change layout direction")}
      className="m-0 flex h-9 min-w-0 items-center gap-1 rounded-md border-0 px-1 py-0"
      data-demo-id="org-editor-layout-switch"
    >
      {(["topDown", "leftRight"] as const).map((mode) => (
        <button
          aria-label={t(mode === "topDown" ? "Vertical layout" : "Horizontal layout")}
          aria-pressed={layoutMode === mode}
          className={cn(
            "flex size-7 cursor-pointer items-center justify-center rounded text-muted-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
            layoutMode === mode && "bg-primary text-primary-foreground hover:bg-primary",
          )}
          key={mode}
          onClick={() => onSelect(mode)}
          type="button"
        >
          {mode === "topDown" ? (
            <HiOutlineQueueList className="size-4" />
          ) : (
            <HiOutlineViewColumns className="size-4" />
          )}
        </button>
      ))}
    </fieldset>
  );
}

export function OrgEditorSearchControl({
  onOpenChange,
  onQueryChange,
  onSelectResult,
  open,
  query,
  queryTokens,
  results,
}: {
  onOpenChange: (open: boolean) => void;
  onQueryChange: (query: string) => void;
  onSelectResult: (result: OrgEditorSearchResult) => void;
  open: boolean;
  query: string;
  queryTokens: string[];
  results: OrgEditorSearchResult[];
}) {
  const t = useUiText();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const hasQuery = query.trim().length > 0;

  useEffect(() => {
    if (!open) return;

    const frameId = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;

      onOpenChange(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onOpenChange(false);
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onOpenChange, open]);

  return (
    <div
      className="flex items-center justify-end gap-1 @[70rem]/editor:relative"
      data-demo-id="org-editor-search"
      onPointerDown={(event) => event.stopPropagation()}
      ref={rootRef}
    >
      <div
        className={cn(
          "grid overflow-hidden transition-all duration-200 ease-out @max-[70rem]/editor:absolute @max-[70rem]/editor:end-0 @max-[70rem]/editor:top-14 @max-[70rem]/editor:max-w-[calc(100cqw-1.5rem)] @max-[70rem]/editor:rounded-lg @max-[70rem]/editor:shadow-md",
          open ? "visible w-72 opacity-100" : "invisible w-0 opacity-0",
        )}
        data-demo-id="org-editor-search-field"
      >
        <div className="relative min-w-0">
          <Input
            aria-label={t("Search the Org Editor canvas")}
            className="h-9 rounded-md border-input bg-background pe-9 shadow-none focus-visible:ring-inset"
            data-demo-id="org-editor-search-input"
            onChange={(event) => onQueryChange(event.currentTarget.value)}
            placeholder={t("Unit or Employee")}
            ref={inputRef}
            value={query}
          />
          {query.length > 0 && (
            <Button
              aria-label={t("Clear search")}
              className="absolute end-1 top-1 size-7 p-0"
              onClick={() => onQueryChange("")}
              size="icon"
              type="button"
              variant="ghost"
            >
              <HiOutlineXMark className="size-4" />
            </Button>
          )}
        </div>
      </div>
      <OrgEditorToolbarButton
        ariaLabel={open ? t("Hide search") : t("Search canvas")}
        dataDemoId="org-editor-search-button"
        onClick={() => onOpenChange(!open)}
        title={t("Search canvas")}
      >
        <HiOutlineMagnifyingGlass />
      </OrgEditorToolbarButton>
      {open && hasQuery && (
        <div
          className="absolute end-0 top-11 z-50 w-[min(420px,calc(100cqw-1.5rem))] overflow-hidden rounded-xl @max-[70rem]/editor:top-24 border border-border/80 bg-popover text-popover-foreground shadow-[0_10px_28px_-22px_rgb(0_0_0/0.45)]"
          data-demo-id="org-editor-search-results"
        >
          {results.length === 0 ? (
            <div className="px-3 py-2.5 text-sm text-muted-foreground">{t("Nothing found")}</div>
          ) : (
            <div className="max-h-96 overflow-auto p-1">
              {results.map((result) => {
                const unitName = getOrgEditorUnitDisplayName(result.unit);

                return (
                  <button
                    className="grid w-full min-w-0 cursor-pointer gap-1 rounded-sm px-2 py-2 text-start outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground"
                    key={result.id}
                    onClick={() => onSelectResult(result)}
                    type="button"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-5 shrink-0 items-center rounded bg-muted px-1.5 text-[11px] font-medium text-muted-foreground">
                        {result.type === "unit" ? t("Unit") : t("Employee")}
                      </span>
                      <span className="min-w-0 truncate text-sm font-medium">
                        {result.type === "unit" ? (
                          <HighlightedText queryTokens={queryTokens} text={unitName} />
                        ) : (
                          <HighlightedText
                            queryTokens={queryTokens}
                            text={result.employee.fullName}
                          />
                        )}
                      </span>
                    </span>
                    {result.type === "employee" ? (
                      <span className="grid min-w-0 gap-0.5 ps-[4.5rem] text-xs text-muted-foreground">
                        <span className="min-w-0 truncate">
                          <HighlightedText queryTokens={queryTokens} text={unitName} />
                        </span>
                        <span className="min-w-0 truncate">
                          {result.employee.username && (
                            <>
                              <HighlightedText
                                queryTokens={queryTokens}
                                text={`@${result.employee.username}`}
                              />
                              {result.employee.email && " · "}
                            </>
                          )}
                          {result.employee.email && (
                            <HighlightedText
                              queryTokens={queryTokens}
                              text={result.employee.email}
                            />
                          )}
                        </span>
                        <EmployeeTags
                          compact
                          queryTokens={queryTokens}
                          tags={result.employee.tags}
                        />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
