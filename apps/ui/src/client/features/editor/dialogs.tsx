import type {
  Employee,
  EmployeeId,
  EmployeeSearchDocument,
  EmployeeTag,
  EmployeeTagAssignment,
  OrgEditorStaffingSlot,
  OrgEditorStaffingSlotId,
  OrgEditorUnitId,
  UnitId,
} from "@org-tools/types";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  HiOutlineFolder,
  HiOutlineUserMinus,
  HiOutlineUserPlus,
  HiOutlineUsers,
} from "react-icons/hi2";
import { ActionIconButton } from "@/components/action-icon-button";
import { EmployeeSourcePicker } from "@/components/employee-source-picker";
import { EmployeeTagPickerPanel } from "@/components/employee-tag-picker";
import { MiddleDot } from "@/components/middle-dot";
import {
  createEmptyEmployeeSearchFilters,
  filterEmployeesBySearch,
  getEmployeeSearchFiltersKey,
  getSearchTokens,
  normalizeSearchValue,
  UnitSearchInput,
} from "@/components/search-controls";
import { SourceEmptyState } from "@/components/source-empty-state";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UnitTree } from "@/components/unit-tree";
import { useAccess } from "@/components/use-access";
import { useAppFormatter, useCountText, useUiText } from "@/i18n/use-ui-text";
import { createUuid } from "@/lib/employee-data";
import {
  countEmployeeIdsInSelection,
  countEmployeeIdsNotInSelection,
} from "@/lib/employee-selection";
import type { EmployeeUnitContext, EmployeeUnitMembership } from "@/lib/employee-unit-contexts";
import { getVisibleUnitIdsForNameSearch } from "@/lib/unit-search";
import { useUnitEmployeeSummary } from "@/lib/unit-summary";
import { useOrgStore } from "@/stores/org-store-context";

type AddEmployeesSourceSection = "employees" | "units";
export type StaffingSlotDialogState = {
  staffingSlotId: OrgEditorStaffingSlotId | null;
  unitId: OrgEditorUnitId;
};
export function AddEmployeesDialog({
  employeeSearchDocumentByEmployeeId,
  employeeUnitMembershipsByEmployeeId,
  employees,
  onAdd,
  onCreate,
  onOpenChange,
  open,
  positionOptions,
  selectionMode = "multiple",
  tagOptions,
  title,
  unitContextsByEmployeeId,
  units,
}: {
  employeeSearchDocumentByEmployeeId: ReadonlyMap<EmployeeId, EmployeeSearchDocument>;
  employeeUnitMembershipsByEmployeeId: ReadonlyMap<EmployeeId, EmployeeUnitMembership>;
  employees: Employee[];
  onAdd: (employeeIds: EmployeeId[]) => void;
  onCreate?: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  positionOptions: string[];
  selectionMode?: "multiple" | "single";
  tagOptions: string[];
  title?: string;
  unitContextsByEmployeeId: ReadonlyMap<EmployeeId, EmployeeUnitContext[]>;
  units: NonNullable<ReturnType<typeof useOrgStore>["units"]>;
}) {
  const getUnitEmployeeSummary = useUnitEmployeeSummary();
  const t = useUiText();
  const countText = useCountText();
  const format = useAppFormatter();
  const roots = units.roots;
  const hasUnits = selectionMode === "multiple" && roots.length > 0;
  const [sourceSection, setSourceSection] = useState<AddEmployeesSourceSection>(
    hasUnits ? "units" : "employees",
  );
  const [unitQuery, setUnitQuery] = useState("");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(createEmptyEmployeeSearchFilters);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<Set<EmployeeId>>(() => new Set());
  const [expandedPickerUnitIds, setExpandedPickerUnitIds] = useState<Set<UnitId>>(
    () => new Set(roots.map((root) => root.id)),
  );
  const deferredQuery = useDeferredValue(query);
  const queryTokens = useMemo(() => getSearchTokens(deferredQuery), [deferredQuery]);
  const unitQueryTokens = useMemo(() => getSearchTokens(unitQuery), [unitQuery]);
  const visibleUnitIds = useMemo(
    () => getVisibleUnitIdsForNameSearch(units.indexes.unitSearchDocuments, unitQueryTokens),
    [unitQueryTokens, units.indexes.unitSearchDocuments],
  );
  const hasVisibleUnits = visibleUnitIds === null || visibleUnitIds.size > 0;
  const foundEmployees = useMemo(
    () =>
      filterEmployeesBySearch({
        employeeSearchDocumentByEmployeeId,
        employeeUnitMembershipsByEmployeeId,
        employees,
        filters,
        queryTokens,
      }),
    [
      employeeSearchDocumentByEmployeeId,
      employeeUnitMembershipsByEmployeeId,
      employees,
      filters,
      queryTokens,
    ],
  );
  const foundEmployeesToAdd = useMemo(
    () => foundEmployees.filter((employee) => !selectedEmployeeIds.has(employee.id)),
    [foundEmployees, selectedEmployeeIds],
  );
  const foundEmployeesToRemove = useMemo(
    () => foundEmployees.filter((employee) => selectedEmployeeIds.has(employee.id)),
    [foundEmployees, selectedEmployeeIds],
  );

  useEffect(() => {
    if (!open) {
      setSourceSection(hasUnits ? "units" : "employees");
      setUnitQuery("");
      setQuery("");
      setFilters(createEmptyEmployeeSearchFilters());
      setSelectedEmployeeIds(new Set());
      setExpandedPickerUnitIds(new Set(roots.map((root) => root.id)));
    }
  }, [hasUnits, open, roots]);

  const togglePickerUnit = (unitId: UnitId) => {
    setExpandedPickerUnitIds((currentUnitIds) => {
      const nextUnitIds = new Set(currentUnitIds);

      if (nextUnitIds.has(unitId)) {
        nextUnitIds.delete(unitId);
      } else {
        nextUnitIds.add(unitId);
      }

      return nextUnitIds;
    });
  };

  const addEmployeeIds = (employeeIds: Iterable<EmployeeId>) => {
    if (selectionMode === "single") {
      const employeeId = [...employeeIds][0];
      setSelectedEmployeeIds(employeeId ? new Set([employeeId]) : new Set());
      return;
    }
    setSelectedEmployeeIds((currentEmployeeIds) => {
      const nextEmployeeIds = new Set(currentEmployeeIds);

      for (const employeeId of employeeIds) {
        nextEmployeeIds.add(employeeId);
      }

      return nextEmployeeIds;
    });
  };

  const removeEmployeeIds = (employeeIds: Iterable<EmployeeId>) => {
    setSelectedEmployeeIds((currentEmployeeIds) => {
      const nextEmployeeIds = new Set(currentEmployeeIds);

      for (const employeeId of employeeIds) {
        nextEmployeeIds.delete(employeeId);
      }

      return nextEmployeeIds;
    });
  };

  const addEmployees = (employees: Employee[]) =>
    addEmployeeIds(employees.map((employee) => employee.id));
  const removeEmployees = (employees: Employee[]) =>
    removeEmployeeIds(employees.map((employee) => employee.id));

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent
        className="flex h-[min(760px,calc(100dvh-32px))] max-w-4xl flex-col overflow-hidden p-0"
        data-demo-id="org-editor-add-employees-dialog"
      >
        <DialogHeader>
          <DialogTitle>{title ?? t("Add Employees to canvas Unit")}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex-1 overflow-hidden">
          <Tabs
            className="h-full min-h-0"
            onValueChange={(value) => setSourceSection(value as AddEmployeesSourceSection)}
            value={sourceSection}
          >
            <TabsList className="mb-3 w-fit shrink-0">
              {hasUnits && (
                <TabsTrigger value="units">
                  <HiOutlineFolder className="size-4" />
                  {t("Units")}
                </TabsTrigger>
              )}
              <TabsTrigger value="employees">
                <HiOutlineUsers className="size-4" />
                {t("Employees")}
              </TabsTrigger>
            </TabsList>
            {hasUnits && (
              <TabsContent className="min-h-0" value="units">
                <section className="flex h-full min-h-0 min-w-0 flex-col">
                  <UnitSearchInput
                    ariaLabel={t("Search Units by name")}
                    onValueChange={setUnitQuery}
                    placeholder={t("Search Units by name")}
                    value={unitQuery}
                  />
                  <ScrollArea className="mt-3 min-h-0 flex-1" scrollbars="none">
                    {hasVisibleUnits ? (
                      <ul className="grid min-w-max gap-2 pb-3">
                        <UnitTree
                          actions={(unit) => {
                            const selectedDeepCount = countEmployeeIdsInSelection(
                              unit.deepEmployeeIds,
                              selectedEmployeeIds,
                            );
                            const newDeepCount = countEmployeeIdsNotInSelection(
                              unit.deepEmployeeIds,
                              selectedEmployeeIds,
                            );

                            return (
                              <>
                                <ActionIconButton
                                  disabled={newDeepCount === 0}
                                  icon={<HiOutlineUserPlus />}
                                  label={t("Add Employees Unit")}
                                  onClick={() => addEmployeeIds(unit.deepEmployeeIds)}
                                  tooltip={t(
                                    "Add all Employees from this Unit and its descendants",
                                  )}
                                />
                                <ActionIconButton
                                  disabled={selectedDeepCount === 0}
                                  icon={<HiOutlineUserMinus />}
                                  label={t("Remove Employees Unit")}
                                  onClick={() => removeEmployeeIds(unit.deepEmployeeIds)}
                                  tooltip={t(
                                    "Remove Employees from this Unit and its descendants from the selection",
                                  )}
                                />
                              </>
                            );
                          }}
                          employeesById={units.indexes.employeesById}
                          expandedUnitIds={expandedPickerUnitIds}
                          onToggle={togglePickerUnit}
                          queryTokens={unitQueryTokens}
                          roots={roots}
                          selected={(unit) => {
                            const selectedDeepCount = countEmployeeIdsInSelection(
                              unit.deepEmployeeIds,
                              selectedEmployeeIds,
                            );

                            return (
                              unit.deepEmployeeIds.length > 0 &&
                              selectedDeepCount === unit.deepEmployeeIds.length
                            );
                          }}
                          subtitle={(unit) => {
                            const selectedDeepCount = countEmployeeIdsInSelection(
                              unit.deepEmployeeIds,
                              selectedEmployeeIds,
                            );
                            const selectionHint =
                              selectedDeepCount > 0
                                ? t("Selected {selected} of {total}", {
                                    selected: format.number(selectedDeepCount),
                                    total: format.number(unit.deepEmployeeIds.length),
                                  })
                                : t("Nothing selected");

                            return (
                              <>
                                <span>{getUnitEmployeeSummary(unit)}</span>
                                <MiddleDot />
                                <span>{selectionHint}</span>
                              </>
                            );
                          }}
                          variant="compact"
                          visibleUnitIds={visibleUnitIds}
                        />
                      </ul>
                    ) : (
                      <SourceEmptyState icon={<HiOutlineFolder className="size-5" />}>
                        {t("No Units found")}
                      </SourceEmptyState>
                    )}
                  </ScrollArea>
                </section>
              </TabsContent>
            )}
            <TabsContent className="min-h-0" value="employees">
              <EmployeeSourcePicker
                addFoundCount={selectionMode === "single" ? 0 : foundEmployeesToAdd.length}
                employeeActions={(employee) => {
                  const selected = selectedEmployeeIds.has(employee.id);

                  return (
                    <Button
                      onClick={() =>
                        selected ? removeEmployees([employee]) : addEmployees([employee])
                      }
                      size="sm"
                      type="button"
                      variant={selected ? "secondary" : "outline"}
                    >
                      {selected ? <HiOutlineUserMinus /> : <HiOutlineUserPlus />}
                      <span>{selected ? t("Remove") : t("Add")}</span>
                    </Button>
                  );
                }}
                employees={foundEmployees}
                filters={filters}
                hasSourceEmployees={employees.length > 0}
                includePositions
                onAddFound={
                  selectionMode === "single"
                    ? () => undefined
                    : () => addEmployees(foundEmployeesToAdd)
                }
                onExcludeFound={
                  selectionMode === "single"
                    ? () => undefined
                    : () => removeEmployees(foundEmployeesToRemove)
                }
                onFiltersChange={setFilters}
                onQueryChange={setQuery}
                positionButtonDemoId="org-editor-add-employees-filter-button"
                positionOptions={positionOptions}
                positionPopoverDemoId="org-editor-add-employees-filter-popover"
                tagOptions={tagOptions}
                unitStructure={units}
                query={query}
                queryTokens={queryTokens}
                removeFoundCount={selectionMode === "single" ? 0 : foundEmployeesToRemove.length}
                resetKey={`org-editor-add-employees:${deferredQuery}:${getEmployeeSearchFiltersKey(filters)}`}
                selected={(employee) => selectedEmployeeIds.has(employee.id)}
                unitContextsByEmployeeId={unitContextsByEmployeeId}
              />
            </TabsContent>
          </Tabs>
        </DialogBody>
        <DialogFooter className="items-center sm:justify-between">
          <div className="text-sm text-muted-foreground">
            {countText("selectedEmployees", { count: selectedEmployeeIds.size })}
          </div>
          <div className="flex gap-2">
            {onCreate && (
              <Button
                onClick={() => {
                  onOpenChange(false);
                  window.setTimeout(onCreate, 0);
                }}
                type="button"
                variant="outline"
              >
                <HiOutlineUserPlus />
                {t("Create")}
              </Button>
            )}
            <Button onClick={() => onOpenChange(false)} type="button" variant="outline">
              {t("Cancel")}
            </Button>
            <Button
              disabled={selectedEmployeeIds.size === 0}
              onClick={() => {
                onAdd([...selectedEmployeeIds]);
                onOpenChange(false);
              }}
              type="button"
            >
              {t("Add")}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function StaffingSlotDialog({
  onOpenChange,
  staffingSlot,
  unitId,
}: {
  onOpenChange: (open: boolean) => void;
  staffingSlot: OrgEditorStaffingSlot | null;
  unitId: OrgEditorUnitId;
}) {
  const t = useUiText();
  const store = useOrgStore();
  const { can } = useAccess();
  const [name, setName] = useState(staffingSlot?.name ?? "");
  const [tags, setTags] = useState<EmployeeTag[]>(() => {
    const definitionById = new Map(store.tagDefinitions.map((tag) => [tag.id, tag] as const));
    return (staffingSlot?.tags ?? []).flatMap((assignment) => {
      const definition = definitionById.get(assignment.tagId);
      return definition ? [{ ...definition, date: assignment.date } satisfies EmployeeTag] : [];
    });
  });

  const save = () => {
    const normalizedName = name.normalize("NFKC").trim().replace(/\s+/gu, " ") || null;
    const assignments: EmployeeTagAssignment[] = tags.map((tag) => {
      let definition = store.tagDefinitions.find(
        (candidate) => normalizeSearchValue(candidate.label) === normalizeSearchValue(tag.label),
      );
      if (!definition) {
        definition = { color: null, id: createUuid(), label: tag.label.trim() };
        store.saveTagDefinition(definition);
      }
      return { date: tag.date, tagId: definition.id };
    });
    if (staffingSlot) {
      store.orgEditor.updateStaffingSlot(unitId, staffingSlot.id, {
        name: normalizedName,
        tags: assignments,
      });
    } else {
      store.orgEditor.addStaffingSlot(unitId, {
        name: normalizedName,
        tags: assignments,
      });
    }
    onOpenChange(false);
  };

  return (
    <Dialog onOpenChange={onOpenChange} open>
      <DialogContent className="flex max-h-[min(680px,calc(100dvh-32px))] max-w-md flex-col overflow-hidden p-0">
        <DialogHeader>
          <DialogTitle>
            {staffingSlot ? t("Edit Staffing slot") : t("Add Staffing slot")}
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="grid min-h-0 gap-3 overflow-auto">
          <label className="grid gap-1.5 text-sm" htmlFor="org-editor-staffing-slot-name">
            <span>{t("Staffing slot name")}</span>
            <Input
              autoFocus
              data-demo-id="org-editor-staffing-slot-name"
              id="org-editor-staffing-slot-name"
              onChange={(event) => setName(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") save();
              }}
              placeholder={t("Staffing slot")}
              value={name}
            />
          </label>
          {can("tag.assign", { unitId }) && (
            <EmployeeTagPickerPanel
              autoFocus={false}
              className="w-full p-0"
              dataDemoId="org-editor-staffing-slot-tags"
              employees={[
                {
                  id: staffingSlot?.id ?? "00000000-0000-4000-8000-000000000000",
                  tags,
                },
              ]}
              footer={false}
              onApply={(updates) => setTags(updates[0]?.tags ?? tags)}
              tagOptions={store.editorUnits?.indexes.tagOptions ?? []}
            />
          )}
        </DialogBody>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)} type="button" variant="outline">
            {t("Cancel")}
          </Button>
          <Button data-demo-id="org-editor-staffing-slot-save" onClick={save} type="button">
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
