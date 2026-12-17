"use client";

import { observer } from "mobx-react-lite";
import dynamic from "next/dynamic";
import type { ComponentType, ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import {
  HiOutlineArrowPath,
  HiOutlineBuildingOffice2,
  HiOutlineCalendarDays,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineCog6Tooth,
  HiOutlineFolder,
  HiOutlineShare,
  HiOutlineUsers,
} from "react-icons/hi2";
import { AccountMenu } from "@/components/account-menu";
import { useAuth } from "@/components/auth-context";
import {
  type ContextHeaderAction,
  ContextHeaderActionContext,
} from "@/components/context-header-action";
import { LanguageToggle } from "@/components/language-toggle";
import { useAppLocale } from "@/components/locale-provider";
import { useStateRuntime } from "@/components/state-runtime-context";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WorkspaceMark } from "@/components/workspace-mark";
import { WorkspaceSearch } from "@/components/workspace-search";
import { type UiTextKey, useUiText } from "@/i18n/use-ui-text";
import { cn } from "@/lib/utils";
import { useOrgStore } from "@/stores/org-store-context";

function TabLoading() {
  const t = useUiText();
  return (
    <span aria-label={t("Loading")} className="m-auto" role="status">
      <HiOutlineArrowPath
        aria-hidden="true"
        className="size-8 animate-spin text-signal motion-reduce:animate-none"
      />
    </span>
  );
}

const AdministrationTab = dynamic(
  () => import("@/components/administration-tab").then((module) => module.AdministrationTab),
  { loading: TabLoading },
);
const CalendarTab = dynamic(
  () => import("@/components/calendar-tab").then((module) => module.CalendarTab),
  { loading: TabLoading },
);
const EmployeesTab = dynamic(
  () => import("@/components/employees-tab").then((module) => module.EmployeesTab),
  { loading: TabLoading },
);
const ExportTab = dynamic(
  () => import("@/components/export-tab").then((module) => module.ExportTab),
  { loading: TabLoading },
);
const OrgStructureEditorTab = dynamic(
  () =>
    import("@/components/org-structure-editor-tab").then((module) => module.OrgStructureEditorTab),
  { loading: TabLoading },
);
const UnitsTab = dynamic(() => import("@/components/units-tab").then((module) => module.UnitsTab), {
  loading: TabLoading,
});

type ProductTabValue =
  | "administration"
  | "calendar"
  | "employees"
  | "export"
  | "orgEditor"
  | "units";

const PRODUCT_NAVIGATION_ITEMS: Array<{
  icon: ComponentType<{ className?: string }>;
  label: UiTextKey;
  value: ProductTabValue;
}> = [
  { icon: HiOutlineUsers, label: "Employees", value: "employees" },
  { icon: HiOutlineFolder, label: "Units", value: "units" },
  { icon: HiOutlineBuildingOffice2, label: "Editor", value: "orgEditor" },
  { icon: HiOutlineCalendarDays, label: "Calendar", value: "calendar" },
  { icon: HiOutlineShare, label: "Data Download", value: "export" },
];

const ADMINISTRATION_NAVIGATION_ITEM = {
  icon: HiOutlineCog6Tooth,
  label: "Administration",
  value: "administration",
} satisfies {
  icon: ComponentType<{ className?: string }>;
  label: UiTextKey;
  value: ProductTabValue;
};

const SIDEBAR_CONTROL_CLASS_NAME =
  "h-10 w-full justify-start gap-3 rounded-xl bg-transparent px-3.5 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground active:bg-sidebar-active focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal/70 focus-visible:ring-offset-0 data-[state=open]:bg-sidebar-active data-[state=open]:text-sidebar-foreground";

function SidebarTooltip({ children, collapsed }: { children: ReactNode; collapsed: boolean }) {
  return (
    <span
      className={cn(
        "sidebar-compact-tooltip pointer-events-none absolute top-1/2 z-10 block -translate-y-1/2 whitespace-nowrap rounded-md bg-foreground px-2.5 py-1.5 text-xs font-medium text-background opacity-0 shadow-[0_8px_20px_-16px_rgb(0_0_0/0.55)] transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 lg:hidden",
        collapsed && "lg:block",
      )}
      role="tooltip"
    >
      {children}
    </span>
  );
}

export const OrgToolsShell = observer(function OrgToolsShell() {
  const store = useOrgStore();
  const t = useUiText();
  const runtime = useStateRuntime();
  const auth = useAuth();
  const { locale } = useAppLocale();
  const [contextHeaderActions, setContextHeaderActions] = useState<ContextHeaderAction[]>([]);
  const sidebarCollapsed = store.sidebarCollapsed;
  const can = useCallback(
    (permission: string) =>
      Boolean(
        auth.bootstrap?.access.isSuperAdmin ||
          auth.bootstrap?.access.grants.some((grant) => grant.permission === permission),
      ),
    [auth.bootstrap],
  );
  const navigationItems = PRODUCT_NAVIGATION_ITEMS.filter((item) => {
    if (item.value === "employees") return can("employee.read");
    if (item.value === "units") return can("unit.read");
    if (item.value === "orgEditor") return can("editor.system.read") || can("view.read");
    if (item.value === "calendar") return can("calendar.read");
    return can("dataDownload.create");
  });
  const accountEmployeeId = auth.bootstrap?.account.employeeId;
  const isSuperAdmin = auth.bootstrap?.account.roleSystemKey === "superAdmin";
  const availableItems = isSuperAdmin
    ? [...navigationItems, ADMINISTRATION_NAVIGATION_ITEM]
    : navigationItems;
  const effectiveActiveTab =
    availableItems.find((item) => item.value === store.activeTab)?.value ??
    availableItems[0]?.value;
  useEffect(() => {
    if (effectiveActiveTab && store.activeTab !== effectiveActiveTab) {
      store.setActiveTab(effectiveActiveTab);
    }
  }, [effectiveActiveTab, store]);
  const registerContextHeaderAction = useCallback((action: ContextHeaderAction) => {
    setContextHeaderActions((currentActions) => [
      ...currentActions.filter((currentAction) => currentAction.id !== action.id),
      action,
    ]);

    return () => {
      setContextHeaderActions((currentActions) =>
        currentActions.filter((currentAction) => currentAction.id !== action.id),
      );
    };
  }, []);

  const activeNavigationItem =
    availableItems.find((item) => item.value === effectiveActiveTab) ??
    ({
      icon: HiOutlineBuildingOffice2,
      label: "Editor",
      value: "orgEditor",
    } satisfies (typeof PRODUCT_NAVIGATION_ITEMS)[number]);
  const ActiveNavigationIcon = activeNavigationItem.icon;
  const sidebarLabelClassName = cn(
    "hidden min-w-0 overflow-hidden truncate whitespace-nowrap opacity-0 transition-[max-width,opacity] duration-200 ease-out motion-reduce:transition-none lg:inline-block",
    sidebarCollapsed ? "lg:max-w-0 lg:opacity-0" : "lg:max-w-[10rem] lg:opacity-100",
  );

  return (
    <ContextHeaderActionContext.Provider value={registerContextHeaderAction}>
      <main
        className="flex h-dvh w-dvw overflow-hidden bg-shell text-foreground"
        data-demo-id="app-shell"
        data-state-pending={runtime.pending ? "true" : "false"}
      >
        <Tabs
          className="min-h-0 min-w-0 flex-1 flex-row"
          dir={locale === "ar" ? "rtl" : "ltr"}
          onValueChange={(value) => {
            if (
              value === "units" ||
              value === "employees" ||
              value === "orgEditor" ||
              value === "export" ||
              value === "calendar" ||
              value === "administration"
            ) {
              store.setActiveTab(value);
            }
          }}
          orientation="vertical"
          value={effectiveActiveTab ?? ""}
        >
          <aside
            className={cn(
              "workspace-sidebar relative z-40 flex h-full w-16 shrink-0 flex-col overflow-visible bg-sidebar text-sidebar-foreground after:absolute after:inset-y-0 after:end-0 after:w-px after:bg-border/80 after:pointer-events-none transition-[width] duration-200 ease-out motion-reduce:transition-none lg:w-60",
              sidebarCollapsed && "lg:w-16",
            )}
            data-collapsed={sidebarCollapsed ? "true" : "false"}
            data-demo-id="app-sidebar"
          >
            <div
              className="flex h-16 shrink-0 items-center gap-3 overflow-hidden px-4"
              data-demo-id="sidebar-header"
            >
              <WorkspaceMark className="size-8 shrink-0" />
              <span className={cn(sidebarLabelClassName, "text-lg font-bold tracking-tight")}>
                {t("Org Tools")}
              </span>
            </div>
            <div className="grid shrink-0 grid-cols-1 gap-4 px-2">
              <AccountMenu
                collapsed={sidebarCollapsed}
                employee={
                  accountEmployeeId
                    ? store.units?.indexes.employeesById.get(accountEmployeeId)
                    : undefined
                }
                labelClassName={sidebarLabelClassName}
                onOpenAdministration={
                  isSuperAdmin ? () => store.setActiveTab("administration") : undefined
                }
                triggerClassName={SIDEBAR_CONTROL_CLASS_NAME}
              />
              <WorkspaceSearch
                items={navigationItems}
                labelClassName={sidebarLabelClassName}
                onSelect={(value) => store.setActiveTab(value)}
                triggerClassName={SIDEBAR_CONTROL_CLASS_NAME}
              />
            </div>
            <nav
              aria-label={t("Product navigation")}
              className="min-h-0 flex-1 px-2 py-4"
              data-demo-id="product-navigation"
            >
              <p
                className={cn(
                  sidebarLabelClassName,
                  "ps-3 text-xs font-medium text-muted-foreground",
                  sidebarCollapsed ? "lg:hidden" : "mb-2",
                )}
              >
                {t("Workspace")}
              </p>
              <TabsList
                className="flex h-auto w-full flex-col items-stretch justify-start gap-1"
                data-demo-id="product-tabs-list"
              >
                {navigationItems.map((item) => {
                  const Icon = item.icon;
                  const label = t(item.label);

                  return (
                    <TabsTrigger
                      aria-label={label}
                      className="group relative h-10 w-full justify-start gap-3 rounded-xl px-3.5 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground active:bg-sidebar-active data-[state=active]:bg-sidebar-active data-[state=active]:text-signal data-[state=active]:hover:bg-sidebar-active"
                      data-demo-id={`tab-${item.value === "orgEditor" ? "org-editor" : item.value}`}
                      key={item.value}
                      title={label}
                      value={item.value}
                    >
                      <Icon className="size-5 shrink-0" />
                      <span className={sidebarLabelClassName} data-sidebar-label="">
                        {label}
                      </span>
                      <SidebarTooltip collapsed={sidebarCollapsed}>{label}</SidebarTooltip>
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </nav>
            <div className="flex shrink-0 flex-col gap-1 p-2 pb-3" data-demo-id="sidebar-actions">
              <div className="group relative">
                <ThemeToggle
                  labelClassName={sidebarLabelClassName}
                  triggerClassName={SIDEBAR_CONTROL_CLASS_NAME}
                />
                <SidebarTooltip collapsed={sidebarCollapsed}>{t("Theme")}</SidebarTooltip>
              </div>
              <div className="group relative">
                <LanguageToggle
                  labelClassName={sidebarLabelClassName}
                  triggerClassName={SIDEBAR_CONTROL_CLASS_NAME}
                />
                <SidebarTooltip collapsed={sidebarCollapsed}>{t("Language")}</SidebarTooltip>
              </div>
              <Button
                aria-label={t(sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar")}
                className="z-40 hidden h-10 w-full shrink-0 justify-start gap-3 rounded-xl bg-transparent px-3.5 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground active:bg-sidebar-active active:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal/70 focus-visible:ring-offset-0 lg:inline-flex"
                data-demo-id="sidebar-toggle"
                onClick={() => store.setSidebarCollapsed(!sidebarCollapsed)}
                title={t(sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar")}
                type="button"
                variant="ghost"
              >
                <HiOutlineChevronLeft
                  className={cn(
                    "!size-5 transition-transform duration-200 ease-out motion-reduce:transition-none",
                    sidebarCollapsed ? "rotate-180 rtl:rotate-0" : "rtl:rotate-180",
                  )}
                />
                <span className={sidebarLabelClassName} data-sidebar-label="">
                  {t(sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar")}
                </span>
              </Button>
            </div>
          </aside>
          <section className="flex min-w-0 flex-1 flex-col bg-shell" data-demo-id="content">
            {effectiveActiveTab !== "orgEditor" && (
              <header
                className="relative z-20 flex h-16 shrink-0 items-center gap-2 bg-shell px-3 md:px-5"
                data-demo-id="app-header"
              >
                <span className="hidden items-center gap-2 text-sm text-muted-foreground xl:flex">
                  {t("Workspace")} <HiOutlineChevronRight className="size-4 rtl:rotate-180" />
                </span>
                <ActiveNavigationIcon className="size-5 shrink-0 text-signal" />
                <h1 className="truncate text-base font-semibold" data-demo-id="app-title">
                  {t(activeNavigationItem.label)}
                </h1>
                <div
                  className="ms-auto flex min-h-9 min-w-9 shrink-0 items-center justify-end gap-2"
                  data-demo-id="context-header-action-slot"
                >
                  {contextHeaderActions.map((contextHeaderAction, index) => {
                    const ContextHeaderActionIcon = contextHeaderAction.icon;
                    return (
                      <div className="group relative flex" key={contextHeaderAction.id}>
                        <Button
                          aria-label={contextHeaderAction.label}
                          className="size-9 shrink-0 px-0 sm:h-9 sm:w-auto sm:px-3"
                          data-demo-id={contextHeaderAction.dataDemoId}
                          disabled={contextHeaderAction.disabled}
                          onClick={contextHeaderAction.onClick}
                          title={contextHeaderAction.label}
                          variant={
                            index === contextHeaderActions.length - 1 ? "default" : "outline"
                          }
                          type="button"
                        >
                          {contextHeaderAction.iconPlacement !== "trailing" && (
                            <ContextHeaderActionIcon className="size-4" />
                          )}
                          <span className="hidden sm:inline">{contextHeaderAction.label}</span>
                          {contextHeaderAction.iconPlacement === "trailing" && (
                            <ContextHeaderActionIcon className="size-4" />
                          )}
                        </Button>
                        <span
                          className="pointer-events-none absolute end-0 top-11 z-30 hidden whitespace-nowrap rounded-md bg-foreground px-2.5 py-1.5 text-xs font-medium text-background group-focus-within:block group-hover:block sm:!hidden"
                          role="tooltip"
                        >
                          {contextHeaderAction.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </header>
            )}
            <TabsContent
              className="workspace-panel flex min-h-0 flex-1 overflow-hidden bg-background md:mx-5 md:mb-5 md:rounded-2xl md:border"
              data-demo-id="units-tab-content"
              value="units"
            >
              <UnitsTab />
            </TabsContent>
            <TabsContent
              className="workspace-panel flex min-h-0 flex-1 overflow-hidden bg-background md:mx-5 md:mb-5 md:rounded-2xl md:border"
              data-demo-id="employees-tab-content"
              value="employees"
            >
              <EmployeesTab />
            </TabsContent>
            <TabsContent
              className="flex min-h-0 flex-1"
              data-demo-id="org-editor-tab-content"
              value="orgEditor"
            >
              <OrgStructureEditorTab />
            </TabsContent>
            <TabsContent
              className="workspace-panel flex min-h-0 flex-1 overflow-hidden bg-background md:mx-5 md:mb-5 md:rounded-2xl md:border"
              data-demo-id="calendar-tab-content"
              value="calendar"
            >
              <CalendarTab />
            </TabsContent>
            <TabsContent
              className="workspace-panel flex min-h-0 flex-1 overflow-hidden bg-background md:mx-5 md:mb-5 md:rounded-2xl md:border"
              data-demo-id="export-tab-content"
              value="export"
            >
              <ExportTab />
            </TabsContent>
            <TabsContent
              className="workspace-panel flex min-h-0 flex-1 overflow-hidden bg-background md:mx-5 md:mb-5 md:rounded-2xl md:border"
              data-demo-id="administration-tab-content"
              value="administration"
            >
              <AdministrationTab />
            </TabsContent>
          </section>
        </Tabs>
      </main>
      {runtime.error && (
        <div
          className="fixed bottom-5 end-5 z-[80] flex items-center gap-3 rounded-md border border-border/80 bg-popover px-3 py-2 text-sm text-popover-foreground"
          data-demo-id="state-write-error"
          role="alert"
        >
          <span>{t("Changes could not be written.")}</span>
          <Button onClick={runtime.retry} size="sm" type="button" variant="secondary">
            {t("Retry")}
          </Button>
        </div>
      )}
    </ContextHeaderActionContext.Provider>
  );
});
