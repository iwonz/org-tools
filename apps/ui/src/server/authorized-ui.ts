import type {
  AccountUiState,
  AuthorizedOrganizationProjection,
  EffectiveAccess,
} from "@org-tools/types";
import { allowedTabs } from "@org-tools/types/security";
import { createBlankOrgToolsState } from "@/lib/org-file";

function buildIndex(projection: AuthorizedOrganizationProjection) {
  const views = projection.views.map(({ id, kind, structure }) => ({
    id,
    kind,
    unitIds: new Set(structure.units.map((unit) => unit.id)),
    staffingSlotIds: new Set(
      structure.units.flatMap((unit) => unit.staffingSlots.map((slot) => slot.id)),
    ),
    elementIds: new Set(structure.canvasElements.map((element) => element.id)),
  }));
  return {
    views,
    viewById: new Map(views.map((view) => [view.id, view])),
    firstView: views.find((view) => view.kind === "system") ?? views[0],
    visibleUnitIds: new Set(views.flatMap((view) => Array.from(view.unitIds))),
    visibleTagIds: new Set(projection.tags.map((tag) => tag.id)),
    visibleCustomFieldIds: new Set(projection.employeeFieldDefinitions.map((field) => field.id)),
    visibleEmployeeIds: new Set(projection.employees.map((employee) => employee.id)),
  };
}

const indexes = new WeakMap<AuthorizedOrganizationProjection, ReturnType<typeof buildIndex>>();
function visibilityIndex(projection: AuthorizedOrganizationProjection) {
  const current = indexes.get(projection);
  if (current) return current;
  const index = buildIndex(projection);
  if (Object.isFrozen(projection)) indexes.set(projection, index);
  return index;
}

export const projectAccountUi = (input: {
  access: EffectiveAccess;
  projection: AuthorizedOrganizationProjection;
  ui: AccountUiState;
}): AccountUiState => {
  const blank = createBlankOrgToolsState(input.ui.theme, input.ui.locale).ui;
  const tabs = allowedTabs(input.access);
  const activeTab = tabs.includes(input.ui.activeTab)
    ? input.ui.activeTab
    : (tabs[0] ?? "employees");
  const indexed = visibilityIndex(input.projection);
  const {
    viewById,
    firstView,
    visibleUnitIds,
    visibleEmployeeIds,
    visibleCustomFieldIds,
    visibleTagIds,
  } = indexed;
  const activeViewId = viewById.has(input.ui.editor.activeViewId)
    ? input.ui.editor.activeViewId
    : (firstView?.id ?? blank.editor.activeViewId);
  const sourceViewUiById = new Map(input.ui.editor.views.map((view) => [view.viewId, view]));
  const blankViewUi = blank.editor.views[0];
  if (!blankViewUi) throw new Error("Blank UI state is invalid.");

  const views = indexed.views.map(({ id, unitIds, staffingSlotIds, elementIds }) => {
    const source = sourceViewUiById.get(id);
    return {
      ...blankViewUi,
      distributionModeUnitIds: (source?.distributionModeUnitIds ?? []).filter((id) =>
        unitIds.has(id),
      ),
      selectedItems: (source?.selectedItems ?? []).filter((item) => {
        if (item.type === "unit") return unitIds.has(item.unitId);
        if (item.type === "employee") {
          return unitIds.has(item.unitId) && visibleEmployeeIds.has(item.employeeId);
        }
        if (item.type === "staffingSlot") {
          return unitIds.has(item.unitId) && staffingSlotIds.has(item.staffingSlotId);
        }
        return elementIds.has(item.elementId);
      }),
      viewId: id,
      viewport: source?.viewport ?? blankViewUi.viewport,
    };
  });
  const safeFilters = (filters: AccountUiState["employees"]["filters"]) => ({
    ...filters,
    customFields: filters.customFields.filter((filter) =>
      visibleCustomFieldIds.has(filter.fieldId),
    ),
    selectedTags: filters.selectedTags.filter((tagId) => visibleTagIds.has(tagId)),
    selectedUnitIds: filters.selectedUnitIds.filter((unitId) => visibleUnitIds.has(unitId)),
  });
  const downloadSourceView = viewById.get(input.ui.download.sourceViewId) ?? firstView;
  const downloadUnitIds = downloadSourceView?.unitIds ?? new Set<string>();
  const downloadFilters = (filters: AccountUiState["download"]["employeeFilters"]) => ({
    ...safeFilters(filters),
    selectedUnitIds: filters.selectedUnitIds.filter((unitId) => downloadUnitIds.has(unitId)),
  });
  const nonCustomDownloadOrder = input.ui.download.jsonTopLevelFieldOrder.filter(
    (field) => !field.startsWith("custom:"),
  );
  const unitsIndex = nonCustomDownloadOrder.indexOf("units");
  const customDownloadOrder = input.projection.employeeFieldDefinitions.map(
    (field) => `custom:${field.id}` as const,
  );
  const jsonTopLevelFieldOrder = [...nonCustomDownloadOrder];
  jsonTopLevelFieldOrder.splice(unitsIndex, 0, ...customDownloadOrder);

  return {
    ...blank,
    activeTab,
    calendar: input.ui.calendar,
    download: {
      ...input.ui.download,
      employeeFilters: downloadFilters(input.ui.download.employeeFilters),
      excludedEmployeeIds: input.ui.download.excludedEmployeeIds.filter((employeeId) =>
        visibleEmployeeIds.has(employeeId),
      ),
      excludedJsonUnitIds: input.ui.download.excludedJsonUnitIds.filter((unitId) =>
        downloadUnitIds.has(unitId),
      ),
      jsonFieldNames: {
        ...input.ui.download.jsonFieldNames,
        custom: Object.fromEntries(
          input.projection.employeeFieldDefinitions.map((field) => [
            field.id,
            input.ui.download.jsonFieldNames.custom[field.id] ?? field.key,
          ]),
        ),
      },
      jsonTopLevelFieldOrder,
      selectedCustomEmployeeFieldIds: input.ui.download.selectedCustomEmployeeFieldIds.filter(
        (fieldId) => visibleCustomFieldIds.has(fieldId),
      ),
      selectedFilters: downloadFilters(input.ui.download.selectedFilters),
      selections: input.ui.download.selections.filter((selection) =>
        selection.type === "employee"
          ? visibleEmployeeIds.has(selection.employeeId)
          : downloadUnitIds.has(selection.unitId),
      ),
      sourceViewId: downloadSourceView?.id ?? blank.download.sourceViewId,
    },
    editor: {
      activeViewId,
      searchOpen: input.ui.editor.searchOpen,
      searchQuery: input.ui.editor.searchQuery,
      views,
    },
    editorImageExport: {
      excludedTagIds: input.ui.editorImageExport.excludedTagIds.filter((tagId) =>
        visibleTagIds.has(tagId),
      ),
      hideStaffingSlots: input.ui.editorImageExport.hideStaffingSlots,
    },
    employees: {
      filters: safeFilters(input.ui.employees.filters),
      query: input.ui.employees.query,
    },
    expandedUnitIds: input.ui.expandedUnitIds.filter((unitId) => visibleUnitIds.has(unitId)),
    locale: input.ui.locale,
    selectedUnitId:
      input.ui.selectedUnitId && visibleUnitIds.has(input.ui.selectedUnitId)
        ? input.ui.selectedUnitId
        : null,
    sidebarCollapsed: input.ui.sidebarCollapsed,
    theme: input.ui.theme,
    units: {
      employeeFilters: safeFilters(input.ui.units.employeeFilters),
      employeeQuery: input.ui.units.employeeQuery,
      unitQuery: input.ui.units.unitQuery,
    },
  };
};
