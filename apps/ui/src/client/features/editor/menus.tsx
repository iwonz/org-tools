import type { Employee, OrgEditorUnit, OrgEditorUnitId } from "@org-tools/types";
import {
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { HiOutlineArrowsRightLeft, HiOutlineChevronRight, HiOutlineTag } from "react-icons/hi2";
import { EmployeeTagPickerPanel } from "@/components/employee-tag-picker";
import { useAppLocale } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import { useUiText } from "@/i18n/use-ui-text";
import {
  applyEditorDistributionBulkToggle,
  getEditorDistributionBulkState,
  getEditorDistributionScopeUnitIds,
} from "@/lib/editor-distribution";
import type { EmployeeTagUpdate } from "@/lib/employee-tags";
import { cn } from "@/lib/utils";
import type { ScreenPoint } from "./primitives";

export function OrgEditorFloatingMenu({
  children,
  point,
}: {
  children: ReactNode;
  point: ScreenPoint;
}) {
  return (
    <div
      className="fixed z-50 grid min-w-60 gap-1 rounded-md border border-border/80 bg-popover p-1 text-popover-foreground shadow-[0_10px_28px_-22px_rgb(0_0_0/0.45)]"
      data-org-editor-context-menu
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => event.stopPropagation()}
      role="menu"
      style={{ left: point.x, top: point.y }}
    >
      {children}
    </div>
  );
}

export function OrgEditorMenuButton({
  ariaChecked,
  ariaExpanded,
  ariaHasPopup,
  buttonRef,
  children,
  dataDemoId,
  disabled = false,
  onClick,
  onFocus,
  onKeyDown,
  variant = "default",
}: {
  ariaChecked?: boolean | "mixed";
  ariaExpanded?: boolean;
  ariaHasPopup?: "menu";
  buttonRef?: Ref<HTMLButtonElement>;
  children: ReactNode;
  dataDemoId?: string;
  disabled?: boolean;
  onClick: () => void;
  onFocus?: (event: ReactFocusEvent<HTMLButtonElement>) => void;
  onKeyDown?: (event: ReactKeyboardEvent<HTMLButtonElement>) => void;
  variant?: "default" | "destructive";
}) {
  if (disabled) return null;

  return (
    <Button
      aria-checked={ariaChecked}
      aria-expanded={ariaExpanded}
      aria-haspopup={ariaHasPopup}
      className={cn(
        "h-8 w-full justify-start gap-2 rounded-sm border-0 bg-transparent px-2 text-left text-sm font-normal shadow-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50 [&>svg]:size-4 [&>svg]:shrink-0",
        variant === "destructive" &&
          "text-destructive hover:bg-destructive/10 hover:text-destructive",
      )}
      data-demo-id={dataDemoId}
      disabled={disabled}
      onClick={onClick}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      ref={buttonRef}
      role={ariaChecked === undefined ? "menuitem" : "menuitemcheckbox"}
      size="sm"
      type="button"
      variant="ghost"
    >
      {children}
    </Button>
  );
}

export function OrgEditorEmployeeTagSubmenu({
  employees,
  onApply,
  tagOptions,
}: {
  employees: Employee[];
  onApply: (updates: EmployeeTagUpdate[]) => void;
  tagOptions: string[];
}) {
  const t = useUiText();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeTimeoutRef = useRef<number | null>(null);
  const datePopoverOpenRef = useRef(false);
  const suppressNextFocusOpenRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<{
    offsetY: number;
    side: "left" | "right";
  }>({ offsetY: 0, side: "right" });

  const cancelClose = () => {
    if (closeTimeoutRef.current === null) return;
    window.clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = null;
  };
  const openSubmenu = () => {
    cancelClose();
    setOpen(true);
  };
  const closeSubmenu = () => {
    cancelClose();
    setOpen(false);
  };
  const scheduleClose = () => {
    if (datePopoverOpenRef.current) return;
    cancelClose();
    closeTimeoutRef.current = window.setTimeout(() => {
      setOpen(false);
      closeTimeoutRef.current = null;
    }, 120);
  };
  const focusSearch = () => {
    window.requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLInputElement>("input")?.focus();
    });
  };

  useEffect(
    () => () => {
      if (closeTimeoutRef.current !== null) {
        window.clearTimeout(closeTimeoutRef.current);
      }
    },
    [],
  );

  useLayoutEffect(() => {
    if (!open) return;

    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel) return;

    const triggerRect = trigger.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const viewportPadding = 8;
    const side =
      triggerRect.right + 4 + panelRect.width <= window.innerWidth - viewportPadding
        ? "right"
        : "left";
    const minOffsetY = viewportPadding - triggerRect.top;
    const maxOffsetY = window.innerHeight - viewportPadding - panelRect.height - triggerRect.top;

    setPlacement({
      offsetY: Math.min(Math.max(0, minOffsetY), Math.max(minOffsetY, maxOffsetY)),
      side,
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const isArrowLeftFromPanel =
        event.key === "ArrowLeft" &&
        event.target instanceof Node &&
        panelRef.current?.contains(event.target) &&
        !(event.target instanceof HTMLInputElement);
      if (event.key !== "Escape" && !isArrowLeftFromPanel) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      if (closeTimeoutRef.current !== null) {
        window.clearTimeout(closeTimeoutRef.current);
        closeTimeoutRef.current = null;
      }
      setOpen(false);
      suppressNextFocusOpenRef.current = true;
      triggerRef.current?.focus();
    };

    window.addEventListener("keydown", handleKeyDown, true);

    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [open]);

  return (
    <div
      className="relative"
      onBlurCapture={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) {
          scheduleClose();
        }
      }}
      onPointerEnter={openSubmenu}
      onPointerLeave={scheduleClose}
      ref={rootRef}
    >
      <OrgEditorMenuButton
        ariaExpanded={open}
        ariaHasPopup="menu"
        buttonRef={triggerRef}
        dataDemoId="org-editor-employee-tags-action"
        onClick={() => setOpen((currentOpen) => !currentOpen)}
        onFocus={() => {
          if (suppressNextFocusOpenRef.current) {
            suppressNextFocusOpenRef.current = false;
            return;
          }

          openSubmenu();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.stopPropagation();
            openSubmenu();
            focusSearch();
          } else if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            closeSubmenu();
          }
        }}
      >
        <HiOutlineTag />
        {t("Tags")}
        <HiOutlineChevronRight className="ml-auto" />
      </OrgEditorMenuButton>
      {open && (
        <div
          className={cn(
            "absolute z-[70] rounded-md border border-border/80 bg-popover text-popover-foreground shadow-[0_10px_28px_-22px_rgb(0_0_0/0.45)]",
            placement.side === "right" ? "left-[calc(100%+0.25rem)]" : "right-[calc(100%+0.25rem)]",
          )}
          data-demo-id="org-editor-employee-tags-submenu"
          data-org-editor-submenu
          ref={panelRef}
          role="menu"
          style={{ top: placement.offsetY }}
        >
          <EmployeeTagPickerPanel
            autoFocus={false}
            dataDemoId="org-editor-employee-tags-panel"
            employees={employees}
            onApply={onApply}
            onDatePopoverOpenChange={(datePopoverOpen) => {
              datePopoverOpenRef.current = datePopoverOpen;
              if (datePopoverOpen) cancelClose();
            }}
            tagOptions={tagOptions}
          />
        </div>
      )}
    </div>
  );
}

export function OrgEditorDistributionScopeSubmenu({
  enabledUnitIds,
  onChange,
  selectedUnitIds,
  units,
}: {
  enabledUnitIds: readonly OrgEditorUnitId[];
  onChange: (unitIds: OrgEditorUnitId[]) => void;
  selectedUnitIds: readonly OrgEditorUnitId[];
  units: readonly OrgEditorUnit[];
}) {
  const t = useUiText();
  const { locale } = useAppLocale();
  const isRtl = locale === "ar";
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeTimeoutRef = useRef<number | null>(null);
  const suppressNextFocusOpenRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<{
    offsetY: number;
    side: "left" | "right";
  }>({ offsetY: 0, side: isRtl ? "left" : "right" });
  const directUnitIds = useMemo(
    () => getEditorDistributionScopeUnitIds(units, selectedUnitIds, "selected"),
    [selectedUnitIds, units],
  );
  const branchUnitIds = useMemo(
    () => getEditorDistributionScopeUnitIds(units, selectedUnitIds, "branches"),
    [selectedUnitIds, units],
  );
  const enabledUnitIdSet = useMemo(() => new Set(enabledUnitIds), [enabledUnitIds]);
  const options = [
    {
      demoId: "org-editor-distribution-selected-action",
      label: t("Selected Units only"),
      unitIds: directUnitIds,
    },
    {
      demoId: "org-editor-distribution-branch-action",
      label: t("Selected Units and descendants"),
      unitIds: branchUnitIds,
    },
  ];

  const cancelClose = () => {
    if (closeTimeoutRef.current === null) return;
    window.clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = null;
  };
  const openSubmenu = () => {
    cancelClose();
    setOpen(true);
  };
  const closeSubmenu = () => {
    cancelClose();
    setOpen(false);
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimeoutRef.current = window.setTimeout(() => {
      setOpen(false);
      closeTimeoutRef.current = null;
    }, 120);
  };
  const focusOption = (index = 0) => {
    window.requestAnimationFrame(() => {
      const buttons = panelRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitemcheckbox"]',
      );
      buttons?.[index]?.focus();
    });
  };

  useEffect(
    () => () => {
      if (closeTimeoutRef.current !== null) window.clearTimeout(closeTimeoutRef.current);
    },
    [],
  );

  useLayoutEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel) return;

    const triggerRect = trigger.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const viewportPadding = 8;
    const preferredSide = isRtl ? "left" : "right";
    const fitsRight =
      triggerRect.right + 4 + panelRect.width <= window.innerWidth - viewportPadding;
    const fitsLeft = triggerRect.left - 4 - panelRect.width >= viewportPadding;
    const side =
      preferredSide === "right"
        ? fitsRight || !fitsLeft
          ? "right"
          : "left"
        : fitsLeft || !fitsRight
          ? "left"
          : "right";
    const minOffsetY = viewportPadding - triggerRect.top;
    const maxOffsetY = window.innerHeight - viewportPadding - panelRect.height - triggerRect.top;
    setPlacement({
      offsetY: Math.min(Math.max(0, minOffsetY), Math.max(minOffsetY, maxOffsetY)),
      side,
    });
  }, [isRtl, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const closeArrow = isRtl ? "ArrowRight" : "ArrowLeft";
      if (event.key !== "Escape" && event.key !== closeArrow) return;
      if (!(event.target instanceof Node) || !panelRef.current?.contains(event.target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (closeTimeoutRef.current !== null) {
        window.clearTimeout(closeTimeoutRef.current);
        closeTimeoutRef.current = null;
      }
      setOpen(false);
      suppressNextFocusOpenRef.current = true;
      triggerRef.current?.focus();
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isRtl, open]);

  const moveFocus = (event: ReactKeyboardEvent<HTMLButtonElement>, optionIndex: number) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const delta = event.key === "ArrowDown" ? 1 : -1;
    focusOption((optionIndex + delta + options.length) % options.length);
  };

  return (
    <div
      className="relative"
      onBlurCapture={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) scheduleClose();
      }}
      onPointerEnter={openSubmenu}
      onPointerLeave={scheduleClose}
      ref={rootRef}
    >
      <OrgEditorMenuButton
        ariaExpanded={open}
        ariaHasPopup="menu"
        buttonRef={triggerRef}
        dataDemoId="org-editor-distribution-mode-action"
        onClick={() => {
          openSubmenu();
          focusOption();
        }}
        onFocus={() => {
          if (suppressNextFocusOpenRef.current) {
            suppressNextFocusOpenRef.current = false;
            return;
          }
          openSubmenu();
        }}
        onKeyDown={(event) => {
          const openArrow = isRtl ? "ArrowLeft" : "ArrowRight";
          if (event.key === openArrow || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.stopPropagation();
            openSubmenu();
            focusOption();
          } else if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            closeSubmenu();
          }
        }}
      >
        <HiOutlineArrowsRightLeft />
        <span className="min-w-0 flex-1 truncate">{t("Distribution mode")}</span>
        <HiOutlineChevronRight className="ms-auto rtl:rotate-180" />
      </OrgEditorMenuButton>
      {open && (
        <div
          className={cn(
            "absolute z-[70] grid min-w-80 gap-1 rounded-md border border-border/80 bg-popover p-1 text-popover-foreground shadow-[0_10px_28px_-22px_rgb(0_0_0/0.45)]",
            placement.side === "right" ? "left-[calc(100%+0.25rem)]" : "right-[calc(100%+0.25rem)]",
          )}
          data-demo-id="org-editor-distribution-mode-submenu"
          data-org-editor-submenu
          ref={panelRef}
          role="menu"
          style={{ top: placement.offsetY }}
        >
          {options.map((option, optionIndex) => {
            const state = getEditorDistributionBulkState(enabledUnitIdSet, option.unitIds);
            return (
              <OrgEditorMenuButton
                ariaChecked={state === "mixed" ? "mixed" : state === "checked"}
                dataDemoId={option.demoId}
                key={option.demoId}
                onClick={() => {
                  onChange(applyEditorDistributionBulkToggle(enabledUnitIds, option.unitIds));
                  closeSubmenu();
                }}
                onKeyDown={(event) => moveFocus(event, optionIndex)}
              >
                <HiOutlineArrowsRightLeft />
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative ms-auto h-4 w-7 shrink-0 rounded-full transition-colors",
                    state === "checked"
                      ? "bg-signal"
                      : state === "mixed"
                        ? "bg-signal/45"
                        : "bg-muted-foreground/35",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 size-3 rounded-full bg-background transition-[inset-inline-start]",
                      state === "checked"
                        ? "start-3.5"
                        : state === "mixed"
                          ? "start-2"
                          : "start-0.5",
                    )}
                  />
                </span>
              </OrgEditorMenuButton>
            );
          })}
        </div>
      )}
    </div>
  );
}
