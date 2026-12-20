import type {
  EmployeeLiveFilterRule,
  OrganizationDocument,
  OrgEditorAnchorRef,
  OrgEditorUnit,
  OrgToolsUiState,
  OrgToolsViewDocument,
  UnitId,
  ViewId,
} from "@org-tools/types";
import { normalizeCustomEmployeeFieldValue } from "@/lib/custom-employee-fields";
import { createEmployeeIdentityKey } from "@/lib/employee-id";
import { getLiveUnitTopologicalOrder, hasEmployeeLiveFilterCriteria } from "@/lib/live-unit-filter";
import {
  hasOrgEditorCanvasElementDependencyCycle,
  ORG_EDITOR_ARROW_ANCHOR_IDS,
  ORG_EDITOR_EMPLOYEE_ANCHOR_IDS,
  ORG_EDITOR_RECT_ANCHOR_IDS,
} from "@/lib/org-editor-canvas";

export { omitUnchangedAvatars, restoreRetainedAvatars } from "./avatar-transfer";
export {
  editCollections,
  overlayMove,
  overlayRecord,
  singleEdit,
  targetedCommand,
} from "./targeted";

export type StateScope = "complete" | "projection";

const assertUniqueIds = (ids: readonly string[], message: string): void => {
  if (new Set(ids).size !== ids.length) throw new Error(message);
};

export const validateOrganizationGraph = (
  organization: OrganizationDocument,
  scope: StateScope,
) => {
  const employees = organization.employees;
  const fieldDefinitions = organization.employeeFieldDefinitions;
  const fieldDefinitionById = new Map(
    fieldDefinitions.map((definition) => [definition.id, definition]),
  );
  const tagIds = new Set(organization.tags.map((tag) => tag.id));
  const employeeIds = new Set(employees.map((employee) => employee.id));
  assertUniqueIds(
    employees.map((employee) => employee.id),
    "State has duplicate Employee IDs.",
  );
  // Projections can hide the only fields distinguishing two real Employees.
  if (scope === "complete") {
    assertUniqueIds(
      employees.map(createEmployeeIdentityKey),
      "State has duplicate Employee identities.",
    );
  }
  for (const employee of employees) {
    if (employee.tags.some((assignment) => !tagIds.has(assignment.tagId))) {
      throw new Error("Employee references a missing Tag.");
    }
    for (const [fieldId, value] of Object.entries(employee.customFieldValues)) {
      const definition = fieldDefinitionById.get(fieldId);
      if (!definition || definition.kind === "template") {
        throw new Error("Employee references a missing stored custom field.");
      }
      try {
        normalizeCustomEmployeeFieldValue(definition, value);
      } catch {
        throw new Error("Employee custom field value is invalid.");
      }
    }
  }
  const views = organization.views;
  assertUniqueIds(
    views.map((view) => view.id),
    "State has duplicate View IDs.",
  );
  const systemViews = views.filter((view) => view.kind === "system");
  if (systemViews.length !== 1) throw new Error("State must contain exactly one system View.");
  const customNameKeys = views.flatMap((view) =>
    view.kind === "custom" ? [view.name.toLocaleLowerCase("en-US")] : [],
  );
  assertUniqueIds(customNameKeys, "State has duplicate custom View names.");
  const allUnitIds: UnitId[] = [];
  const unitIdsByViewId = new Map<ViewId, Set<UnitId>>();
  const unitsByViewId = new Map<ViewId, Map<UnitId, OrgEditorUnit>>();
  const elementIdsByViewId = new Map<ViewId, Set<string>>();
  const checkFilter = (filters: Pick<EmployeeLiveFilterRule, "selectedTags" | "customFields">) => {
    if (filters.selectedTags.some((tagId) => !tagIds.has(tagId)))
      throw new Error("Filter references a missing Tag.");
    if (filters.customFields.some((filter) => !fieldDefinitionById.has(filter.fieldId)))
      throw new Error("Filter references a missing custom field.");
  };
  for (const view of views) {
    if (view.structure.settings.excludedEmployeeTagIds?.some((id) => !tagIds.has(id))) {
      throw new Error("View settings reference a missing Tag.");
    }
    const units = view.structure.units;
    const unitIds = new Set(units.map((unit) => unit.id));
    const unitById = new Map(units.map((unit) => [unit.id, unit] as const));
    const staffingSlotIds = units.flatMap((unit) =>
      unit.staffingSlots.map((position) => position.id),
    );
    const canvasElements = view.structure.canvasElements;
    const elementById = new Map(canvasElements.map((element) => [element.id, element] as const));
    const elementIds = new Set(elementById.keys());
    unitIdsByViewId.set(view.id, unitIds);
    unitsByViewId.set(view.id, unitById);
    elementIdsByViewId.set(view.id, elementIds);
    allUnitIds.push(...unitIds);
    assertUniqueIds(
      canvasElements.map((element) => element.id),
      "State has duplicate canvas element IDs inside a View.",
    );
    assertUniqueIds(staffingSlotIds, "State has duplicate Staffing Slot IDs inside a View.");
    const validateAnchorRef = (ref: OrgEditorAnchorRef) => {
      if (ref.owner.type === "unit") {
        if (!unitIds.has(ref.owner.unitId))
          throw new Error("Canvas anchor references a missing Unit.");
        if (!(ORG_EDITOR_RECT_ANCHOR_IDS as readonly string[]).includes(ref.anchorId)) {
          throw new Error("Canvas Unit anchor is invalid.");
        }
        return;
      }
      if (ref.owner.type === "employee") {
        const ownerUnit = unitById.get(ref.owner.unitId);
        if (!ownerUnit || !employeeIds.has(ref.owner.employeeId)) {
          throw new Error("Canvas anchor references a missing Employee occurrence.");
        }
        if (
          ownerUnit.liveFilter === null &&
          !ownerUnit.employeeIds.includes(ref.owner.employeeId)
        ) {
          throw new Error("Canvas anchor references a missing Employee occurrence.");
        }
        if (!(ORG_EDITOR_EMPLOYEE_ANCHOR_IDS as readonly string[]).includes(ref.anchorId)) {
          throw new Error("Canvas Employee anchor is invalid.");
        }
        return;
      }
      if (ref.owner.type === "staffingSlot") {
        const owner = ref.owner;
        const ownerUnit = unitById.get(owner.unitId);
        if (!ownerUnit?.staffingSlots.some((position) => position.id === owner.staffingSlotId)) {
          throw new Error("Canvas anchor references a missing Staffing Slot.");
        }
        if (!(ORG_EDITOR_EMPLOYEE_ANCHOR_IDS as readonly string[]).includes(ref.anchorId)) {
          throw new Error("Canvas Staffing Slot anchor is invalid.");
        }
        return;
      }
      const target = elementById.get(ref.owner.elementId);
      if (!target) throw new Error("Canvas anchor references a missing element.");
      const validAnchors =
        target.type === "arrow" ? ORG_EDITOR_ARROW_ANCHOR_IDS : ORG_EDITOR_RECT_ANCHOR_IDS;
      if (!(validAnchors as readonly string[]).includes(ref.anchorId)) {
        throw new Error("Canvas element anchor is invalid.");
      }
    };
    for (const element of canvasElements) {
      const refs =
        element.type === "arrow"
          ? [element.start.attachment?.target, element.end.attachment?.target]
          : [element.attachment?.target];
      for (const ref of refs) if (ref) validateAnchorRef(ref);
    }
    if (hasOrgEditorCanvasElementDependencyCycle(canvasElements)) {
      throw new Error("State has a cyclic canvas attachment graph.");
    }
    for (const unit of units) {
      if (unit.parentId !== null && !unitIds.has(unit.parentId)) {
        throw new Error(`Unit "${unit.name}" references a missing parent Unit.`);
      }
      assertUniqueIds(unit.employeeIds, `Unit "${unit.name}" has duplicate Employee assignments.`);
      const positionIds = unit.employeePositions.map((position) => position.employeeId);
      assertUniqueIds(positionIds, `Unit "${unit.name}" has duplicate position assignments.`);
      const referenced = [
        ...unit.employeeIds,
        ...positionIds,
        ...(unit.bossEmployeeId ? [unit.bossEmployeeId] : []),
      ];
      if (referenced.some((employeeId) => !employeeIds.has(employeeId))) {
        throw new Error(`Unit "${unit.name}" references a missing Employee.`);
      }
      for (const staffingSlot of unit.staffingSlots) {
        if (staffingSlot.tags.some((tag) => !tagIds.has(tag.tagId))) {
          throw new Error(`Unit "${unit.name}" Staffing Slot references a missing Tag.`);
        }
      }
      if (!unit.liveFilter) {
        if (positionIds.some((employeeId) => !unit.employeeIds.includes(employeeId))) {
          throw new Error(`Unit "${unit.name}" has a position without an Employee assignment.`);
        }
        if (unit.bossEmployeeId !== null && !unit.employeeIds.includes(unit.bossEmployeeId)) {
          throw new Error(`Unit "${unit.name}" has an unassigned boss.`);
        }
      } else {
        checkFilter(unit.liveFilter);
        if (!hasEmployeeLiveFilterCriteria(unit.liveFilter)) {
          throw new Error(`Live Unit "${unit.name}" has an empty filter rule.`);
        }
        if (unit.liveFilter.selectedUnitIds.some((unitId) => !unitIds.has(unitId))) {
          throw new Error(`Live Unit "${unit.name}" references a missing Unit in its View.`);
        }
        if (unit.liveFilter.selectedUnitIds.includes(unit.id)) {
          throw new Error(`Live Unit "${unit.name}" cannot reference itself.`);
        }
      }
    }
    const visited = new Set<UnitId>();
    const visiting = new Set<UnitId>();
    const visitParent = (unitId: UnitId): void => {
      if (visited.has(unitId)) return;
      if (visiting.has(unitId)) throw new Error("State has a cyclic Unit hierarchy.");
      visiting.add(unitId);
      const parentId = unitById.get(unitId)?.parentId;
      if (parentId) visitParent(parentId);
      visiting.delete(unitId);
      visited.add(unitId);
    };
    for (const unitId of unitIds) visitParent(unitId);
    getLiveUnitTopologicalOrder(units);
  }
  assertUniqueIds(allUnitIds, "State has duplicate Unit IDs across Views.");
  const systemView = systemViews[0] as OrgToolsViewDocument;
  const systemUnitIds = unitIdsByViewId.get(systemView.id) ?? new Set<UnitId>();
  return {
    checkFilter,
    employeeIds,
    fieldDefinitionById,
    systemUnitIds,
    unitIdsByViewId,
    unitsByViewId,
    elementIdsByViewId,
  };
};

export function validateUiReferences(
  ui: OrgToolsUiState,
  graph: ReturnType<typeof validateOrganizationGraph>,
) {
  const {
    checkFilter,
    employeeIds,
    fieldDefinitionById,
    systemUnitIds,
    unitIdsByViewId,
    unitsByViewId,
    elementIdsByViewId,
  } = graph;
  const systemFilters = [ui.employees.filters, ui.units.employeeFilters];
  const downloadFilters = [ui.download.employeeFilters, ui.download.selectedFilters];
  const allFilters = [...systemFilters, ...downloadFilters];
  if (ui.selectedUnitId !== null && !systemUnitIds.has(ui.selectedUnitId)) {
    throw new Error("Selected Unit does not exist.");
  }
  if (ui.expandedUnitIds.some((unitId) => !systemUnitIds.has(unitId))) {
    throw new Error("Expanded Units do not exist.");
  }
  for (const filters of allFilters) checkFilter(filters);
  const customOrderIds = ui.download.jsonTopLevelFieldOrder.flatMap((key) =>
    key.startsWith("custom:") ? [key.slice(7)] : [],
  );
  if (
    customOrderIds.length !== fieldDefinitionById.size ||
    customOrderIds.some((id) => !fieldDefinitionById.has(id))
  )
    throw new Error("Download custom field order is invalid.");
  if (ui.download.selectedCustomEmployeeFieldIds.some((id) => !fieldDefinitionById.has(id)))
    throw new Error("Download selects a missing custom field.");
  if (Object.keys(ui.download.jsonFieldNames.custom).some((id) => !fieldDefinitionById.has(id)))
    throw new Error("Download names a missing custom field.");
  const viewIds = unitIdsByViewId;
  if (!viewIds.has(ui.editor.activeViewId)) throw new Error("Active View does not exist.");
  if (!viewIds.has(ui.download.sourceViewId)) throw new Error("Download View does not exist.");
  assertUniqueIds(
    ui.editor.views.map((viewUi) => viewUi.viewId),
    "Editor View UI entries must be unique.",
  );
  if (
    ui.editor.views.length !== viewIds.size ||
    ui.editor.views.some((viewUi) => !viewIds.has(viewUi.viewId))
  ) {
    throw new Error("Editor View UI must match organization Views.");
  }
  for (const viewUi of ui.editor.views) {
    const viewUnitIds = unitIdsByViewId.get(viewUi.viewId) ?? new Set<UnitId>();
    const viewElementIds = elementIdsByViewId.get(viewUi.viewId) ?? new Set<string>();
    assertUniqueIds(viewUi.distributionModeUnitIds, "Distribution mode Unit IDs must be unique.");
    if (viewUi.distributionModeUnitIds.some((unitId) => !viewUnitIds.has(unitId))) {
      throw new Error("Distribution mode references a Unit outside its View.");
    }
    for (const item of viewUi.selectedItems) {
      if (item.type === "element") {
        if (!viewElementIds.has(item.elementId))
          throw new Error("Editor selects a missing element.");
        continue;
      }
      if (!viewUnitIds.has(item.unitId)) throw new Error("Editor selects a missing Unit.");
      if (item.type === "employee" && !employeeIds.has(item.employeeId)) {
        throw new Error("Editor selects a missing Employee.");
      }
      if (item.type === "staffingSlot") {
        const unit = unitsByViewId.get(viewUi.viewId)?.get(item.unitId);
        if (!unit?.staffingSlots.some((position) => position.id === item.staffingSlotId)) {
          throw new Error("Editor selects a missing Staffing Slot.");
        }
      }
    }
  }
  const downloadUnitIds = unitIdsByViewId.get(ui.download.sourceViewId) ?? new Set<UnitId>();
  if (
    systemFilters.some((filters) =>
      filters.selectedUnitIds.some((unitId) => !systemUnitIds.has(unitId)),
    )
  ) {
    throw new Error("System filters reference a Unit outside the system View.");
  }
  if (
    downloadFilters.some((filters) =>
      filters.selectedUnitIds.some((unitId) => !downloadUnitIds.has(unitId)),
    )
  ) {
    throw new Error("Download filters reference a Unit outside its source View.");
  }
  if (
    ui.download.selections.some(
      (selection) => selection.type === "unit" && !downloadUnitIds.has(selection.unitId),
    ) ||
    ui.download.excludedJsonUnitIds.some((unitId) => !downloadUnitIds.has(unitId))
  ) {
    throw new Error("Download references a Unit outside its source View.");
  }
  assertUniqueIds(ui.expandedUnitIds, "Expanded Unit IDs must be unique.");
}

export { normalizeCanvasElement } from "./canvas-document";
export { hasExactKeys, isFiniteNumber, isRecord, isString } from "./document-guards";
export { overlayView, viewChange } from "./view-change";
