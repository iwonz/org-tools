"use client";

import type { Employee } from "@org-tools/types";
import { observer } from "mobx-react-lite";
import dynamic from "next/dynamic";
import { useDeferredValue, useMemo, useState } from "react";
import {
  HiOutlineAdjustmentsHorizontal,
  HiOutlineArrowUpTray,
  HiOutlineTag,
  HiOutlineUserPlus,
  HiOutlineUsers,
} from "react-icons/hi2";

import { useContextHeaderAction } from "@/components/context-header-action";
import { EmployeeCardActions } from "@/components/employee-card-actions";
import { EmployeeCardList, EmployeeIdentity } from "@/components/employee-card-list";
import { EmployeeDialog } from "@/components/employee-dialog";
import { EmployeeModelDialog } from "@/components/employee-model-dialog";
import { HighlightedText } from "@/components/highlighted-text";
import {
  EmployeeSearchInput,
  getEmployeeSearchFiltersKey,
  getEmployeesForSearch,
  getSearchTokens,
  hasActiveEmployeeSearchFilters,
} from "@/components/search-controls";
import { TopLevelEmptyState } from "@/components/source-empty-state";
import { TagCatalogDialog } from "@/components/tag-catalog-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ProductSurface } from "@/components/ui/product-surface";
import { useAccess } from "@/components/use-access";
import { useCountText, useUiText } from "@/i18n/use-ui-text";
import { useOrgStore } from "@/stores/org-store-context";

const ImportDialog = dynamic(() =>
  import("@/client/features/employees").then((module) => module.EmployeeImportDialog),
);

export const EmployeesTab = observer(() => {
  const store = useOrgStore();
  const t = useUiText();
  const countText = useCountText();
  const { can, access } = useAccess();
  const [importOpen, setImportOpen] = useState(false);
  const units = store.units;
  const { filters, query } = store.employeesUi;
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isModelOpen, setIsModelOpen] = useState(false);
  const [isTagsOpen, setIsTagsOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [deletingEmployee, setDeletingEmployee] = useState<Employee | null>(null);
  useContextHeaderAction(
    can("employee.model.update")
      ? {
          dataDemoId: "employee-model-button",
          icon: HiOutlineAdjustmentsHorizontal,
          id: "employee-model",
          label: t("Employee model"),
          onClick: () => setIsModelOpen(true),
        }
      : null,
  );
  useContextHeaderAction(
    can("tag.create") || can("tag.update") || can("tag.delete")
      ? {
          dataDemoId: "employee-tags-button",
          icon: HiOutlineTag,
          id: "employee-tags",
          label: t("Tags"),
          onClick: () => setIsTagsOpen(true),
        }
      : null,
  );
  useContextHeaderAction(
    access?.isSuperAdmin
      ? {
          dataDemoId: "employee-import-button",
          id: "employee-import",
          icon: HiOutlineArrowUpTray,
          label: t("Import JSON"),
          onClick: () => setImportOpen(true),
        }
      : null,
  );
  useContextHeaderAction(
    can("employee.create")
      ? {
          dataDemoId: "employee-create-button",
          icon: HiOutlineUserPlus,
          id: "add-employee",
          label: t("Add Employee"),
          onClick: () => setIsCreateOpen(true),
        }
      : null,
  );
  const deferredQuery = useDeferredValue(query);
  const queryTokens = useMemo(() => getSearchTokens(deferredQuery), [deferredQuery]);
  const sortedEmployees = units?.indexes.employeesByName ?? [];
  const canForEmployee = (
    employee: Employee,
    permission: "employee.assignments.update" | "employee.update" | "tag.assign",
  ) => {
    const contexts = store.employeeUnitContextsByEmployeeId.get(employee.id) ?? [];
    return (
      can(permission, { employeeId: employee.id }) ||
      contexts.some((context) =>
        can(permission, { employeeId: employee.id, unitId: context.unitId }),
      )
    );
  };
  const hasSearch = queryTokens.length > 0 || hasActiveEmployeeSearchFilters(filters);
  const visibleEmployees = useMemo(() => {
    if (!units) return [];

    return getEmployeesForSearch({
      employeeSearchDocumentByEmployeeId: units.indexes.employeeSearchDocumentByEmployeeId,
      employeeUnitMembershipsByEmployeeId: store.employeeUnitMembershipsByEmployeeId,
      employees: sortedEmployees,
      filters,
      queryTokens,
    });
  }, [filters, queryTokens, sortedEmployees, store.employeeUnitMembershipsByEmployeeId, units]);

  if (!units) return null;

  return (
    <section
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-transparent"
      data-demo-id="employees-tab"
    >
      {sortedEmployees.length === 0 ? (
        <TopLevelEmptyState
          description={t("Create the first Employee to start building your organization.")}
          icon={<HiOutlineUsers className="size-6" />}
          title={t("No Employees yet")}
        />
      ) : (
        <ProductSurface className="flex min-h-0 flex-1 flex-col" data-demo-id="employees-surface">
          <div
            className="flex min-h-16 shrink-0 flex-wrap items-start gap-3 border-b bg-muted/20 px-5 py-4"
            data-demo-id="employees-header"
          >
            <div
              className="grid min-w-0 max-w-2xl flex-1 gap-2"
              data-demo-id="employees-search-column"
            >
              <EmployeeSearchInput
                ariaLabel={t("Search Employees")}
                className="w-full"
                dataDemoId="employees-search"
                filters={filters}
                onFiltersChange={(nextFilters) => store.setEmployeesUi(query, nextFilters)}
                onValueChange={(nextQuery) => store.setEmployeesUi(nextQuery, filters)}
                placeholder={t("Search Employees")}
                positionButtonDemoId="employees-position-filter"
                positionOptions={units.indexes.positionOptions}
                positionPopoverDemoId="employees-position-popover"
                tagOptions={units.indexes.tagOptions}
                value={query}
              />
              <div
                className="px-1 text-xs font-medium text-muted-foreground"
                data-demo-id="employees-summary"
              >
                <span data-demo-id="employees-total-count">
                  {countText("employees", { count: sortedEmployees.length })}
                </span>
                {hasSearch && (
                  <>
                    {" "}
                    <span data-demo-id="employees-match-count">
                      · {countText("matches", { count: visibleEmployees.length })}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
          <EmployeeCardList
            actions={(employee) => {
              return (
                <EmployeeCardActions
                  canAssignTags={canForEmployee(employee, "tag.assign")}
                  canDelete={can("employee.delete")}
                  canEdit={
                    canForEmployee(employee, "employee.update") ||
                    canForEmployee(employee, "employee.assignments.update")
                  }
                  employee={employee}
                  onApplyTags={store.updateEmployeeTags}
                  onDelete={setDeletingEmployee}
                  onEdit={setEditingEmployee}
                  tagOptions={units.indexes.tagOptions}
                  tagPickerDataDemoId="employees-tag-picker"
                />
              );
            }}
            className="flex-1 p-0"
            dataDemoId="employees-list"
            displayContext="employees"
            employees={visibleEmployees}
            emptyState={hasSearch ? t("No Employees found") : t("No Employees yet")}
            name={(employee) => (
              <HighlightedText queryTokens={queryTokens} text={employee.fullName} />
            )}
            onUnitContextClick={(unitContext) => {
              store.selectUnitFromEmployeeCard(unitContext.unitId);
            }}
            resetKey={`employees:${deferredQuery}:${getEmployeeSearchFiltersKey(filters)}`}
            queryTokens={queryTokens}
            subtitle={(employee) => (
              <EmployeeIdentity employee={employee} queryTokens={queryTokens} />
            )}
            unitContextsByEmployeeId={store.employeeUnitContextsByEmployeeId}
          />
        </ProductSurface>
      )}
      {access?.isSuperAdmin && importOpen && <ImportDialog onClose={() => setImportOpen(false)} />}
      {can("employee.create") && isCreateOpen && (
        <EmployeeDialog
          canAssignTags={can("tag.assign")}
          canEditAssignments={can("employee.assignments.update")}
          canEditFields
          mode="global"
          onOpenChange={setIsCreateOpen}
          onSave={(fields, memberships, customOptionDrafts) =>
            store.createEmployee(fields, memberships, store.systemOrgViewId, customOptionDrafts)
          }
          open={isCreateOpen}
          tagOptions={units.indexes.tagOptions}
          units={units}
        />
      )}
      {editingEmployee &&
        (canForEmployee(editingEmployee, "employee.update") ||
          canForEmployee(editingEmployee, "employee.assignments.update") ||
          canForEmployee(editingEmployee, "tag.assign")) && (
          <EmployeeDialog
            canAssignTags={canForEmployee(editingEmployee, "tag.assign")}
            canEditAssignments={canForEmployee(editingEmployee, "employee.assignments.update")}
            canEditFields={canForEmployee(editingEmployee, "employee.update")}
            employee={editingEmployee}
            mode="global"
            onOpenChange={(open) => !open && setEditingEmployee(null)}
            onSave={(fields, memberships, customOptionDrafts) =>
              store.updateEmployee(
                editingEmployee.id,
                fields,
                memberships,
                store.systemOrgViewId,
                customOptionDrafts,
              )
            }
            open={Boolean(editingEmployee)}
            tagOptions={units.indexes.tagOptions}
            units={units}
          />
        )}
      <AlertDialog
        onOpenChange={(open) => !open && setDeletingEmployee(null)}
        open={Boolean(deletingEmployee)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Delete Employee?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingEmployee
                ? t("Employee {name} will be removed from the catalog and every Team.", {
                    name: deletingEmployee.fullName,
                  })
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-demo-id="confirm-delete-employee"
              onClick={() => {
                if (deletingEmployee) {
                  store.deleteOrganizationEmployee(deletingEmployee.id);
                }
                setDeletingEmployee(null);
              }}
            >
              {t("Delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {can("employee.model.update") && (
        <EmployeeModelDialog onOpenChange={setIsModelOpen} open={isModelOpen} />
      )}
      {(can("tag.create") || can("tag.update") || can("tag.delete")) && (
        <TagCatalogDialog onOpenChange={setIsTagsOpen} open={isTagsOpen} />
      )}
    </section>
  );
});
