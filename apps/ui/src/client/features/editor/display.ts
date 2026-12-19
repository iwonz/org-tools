import type {
  Employee,
  EmployeeId,
  EmployeeSearchDocument,
  EmployeeTag,
  OrgEditorUnitId,
} from "@org-tools/types";
import { useDeferredValue, useLayoutEffect, useMemo, useState } from "react";
import { getSearchTokens, normalizeSearchValue } from "@/components/search-controls";
import { useAppFormatter, useUiText } from "@/i18n/use-ui-text";
import {
  buildEditorEmployeeUnitIndex,
  buildEditorOrdinaryEmployeeUnitIndex,
} from "@/lib/editor-distribution";
import {
  type EmployeeDisplayVisualLayout,
  layoutEmployeeDisplayRichLines,
  renderEmployeeDisplayRichLines,
} from "@/lib/employee-display";
import {
  employeeDisplayTextMeasureEngine,
  getEmployeeDisplayUiFontFamily,
} from "@/lib/employee-display-measure";
import {
  buildEmployeeUnitContextIndex,
  buildEmployeeUnitMembershipIndex,
  createOrgUnitContext,
} from "@/lib/employee-unit-contexts";
import {
  buildOrgEditorUnitSummaryById,
  buildOrgEditorUnitTagSummary,
  buildViewDisplayUnits,
  getOrgEditorEmployeeRowHeightForDisplayLines,
  getOrgEditorEmployeeRowHeightForTagLabels,
  getOrgEditorEmployeeRowHeightForVisualLayout,
  getOrgEditorEmployeeTextMaxWidth,
  getOrgEditorOrderedUnitRows,
  getOrgEditorUnitDisplayName,
  getOrgEditorUnitTagFooterHeight,
  getOrgEditorUnitWidth,
  type OrgEditorSourceIndex,
  type OrgEditorUnitTagSummary,
  setOrgEditorUnitRowHeights,
  setOrgEditorUnitTagFooterHeight,
} from "@/lib/org-editor";
import type { OrgEditorImageExportSource } from "@/lib/org-editor-image-export-source";
import type { useOrgStore } from "@/stores/org-store-context";
import { getPrimaryOrgEditorRootUnit } from "./candidates";
import type { OrgEditorSearchResult } from "./controls";

const EMPTY_EMPLOYEE_MAP = new Map<EmployeeId, Employee>();
const EMPTY_SEARCH_DOCUMENT_MAP = new Map<EmployeeId, EmployeeSearchDocument>();
const ORG_EDITOR_SEARCH_RESULT_LIMIT = 36;
const matchesSearchTokens = (searchText: string, queryTokens: string[]) =>
  queryTokens.every((token) => searchText.includes(token));

export function useEditorDisplay({
  store,
  measurementRevision,
  textDirection,
  searchQuery,
}: {
  store: ReturnType<typeof useOrgStore>;
  measurementRevision: number;
  textDirection: "ltr" | "rtl";
  searchQuery: string;
}) {
  const t = useUiText();
  const format = useAppFormatter();
  const units = store.editorUnits;
  const editor = store.orgEditor;
  const viewSettings = editor.settings;
  const activeEditorStructure = units;
  const availableEmployees = activeEditorStructure?.allEmployees ?? [];
  const employeeUnitMembershipsByEmployeeId = useMemo(
    () =>
      buildEmployeeUnitMembershipIndex(
        availableEmployees,
        activeEditorStructure?.indexes.unitsById,
      ),
    [activeEditorStructure?.indexes.unitsById, availableEmployees],
  );
  const employeeUnitContextsByEmployeeId = useMemo(
    () => buildEmployeeUnitContextIndex(availableEmployees),
    [availableEmployees],
  );
  const employeeById = activeEditorStructure?.indexes.employeesById ?? EMPTY_EMPLOYEE_MAP;
  const employeeSearchDocumentByEmployeeId =
    activeEditorStructure?.indexes.employeeSearchDocumentByEmployeeId ?? EMPTY_SEARCH_DOCUMENT_MAP;
  const positionOptions = activeEditorStructure?.indexes.positionOptions ?? [];
  const tagOptions = activeEditorStructure?.indexes.tagOptions ?? [];
  const tagOrder = useMemo(() => store.tagDefinitions.map((tag) => tag.id), [store.tagDefinitions]);
  const staffingSlotTagsById = useMemo(() => {
    const definitionById = new Map(store.tagDefinitions.map((tag) => [tag.id, tag] as const));
    return new Map(
      editor.units.flatMap((unit) =>
        unit.staffingSlots.map(
          (position) =>
            [
              position.id,
              position.tags.flatMap((assignment) => {
                const definition = definitionById.get(assignment.tagId);
                return definition
                  ? [{ ...definition, date: assignment.date } satisfies EmployeeTag]
                  : [];
              }),
            ] as const,
        ),
      ),
    );
  }, [editor.units, store.tagDefinitions]);
  const resolvedLiveEmployeeIdsByUnitId = editor.resolvedLiveEmployeeIdsByUnitId;
  const displayUnits = useMemo(
    () =>
      buildViewDisplayUnits(
        editor.units,
        resolvedLiveEmployeeIdsByUnitId,
        employeeById,
        viewSettings.excludedEmployeeTagIds,
      ),
    [
      editor.units,
      resolvedLiveEmployeeIdsByUnitId,
      employeeById,
      viewSettings.excludedEmployeeTagIds,
    ],
  );
  const distributionModeUnitIdSet = useMemo(
    () => new Set(editor.distributionModeUnitIds),
    [editor.distributionModeUnitIds],
  );
  const distributionUnitIdsByEmployeeId = useMemo(
    () => buildEditorEmployeeUnitIndex(displayUnits),
    [displayUnits],
  );
  const ordinaryUnitIdsByEmployeeId = useMemo(
    () =>
      buildEditorOrdinaryEmployeeUnitIndex(
        distributionUnitIdsByEmployeeId,
        distributionModeUnitIdSet,
      ),
    [distributionUnitIdsByEmployeeId, distributionModeUnitIdSet],
  );
  const employeeRowGeometryByUnitId = useMemo(() => {
    const geometryByUnitId = new Map<
      OrgEditorUnitId,
      {
        heights: ReadonlyMap<string, number>;
        layouts: ReadonlyMap<string, EmployeeDisplayVisualLayout>;
        orderedRows: ReturnType<typeof getOrgEditorOrderedUnitRows>;
      }
    >();
    for (const unit of displayUnits) {
      const availableWidth = Math.max(
        80,
        getOrgEditorEmployeeTextMaxWidth(getOrgEditorUnitWidth(unit)),
      );
      const heights = new Map<string, number>();
      const layouts = new Map<string, EmployeeDisplayVisualLayout>();
      const orderedRows = getOrgEditorOrderedUnitRows(
        unit,
        employeeById,
        viewSettings.groupByTag,
        tagOrder,
      );
      for (const row of orderedRows) {
        if (row.type === "employee") {
          const employee = employeeById.get(row.employeeId);
          const unitPosition = employee?.unitPositions.find(
            (position) => position.unitId === unit.id,
          );
          const richLayout = employee
            ? layoutEmployeeDisplayRichLines(
                renderEmployeeDisplayRichLines({
                  customEmployeeFieldDefinitions: store.employeeFieldDefinitions,
                  employee,
                  format: store.employeeDisplayFormats.editor,
                  positionNotSpecifiedLabel: t("Position not specified"),
                  unitContexts: unitPosition ? [createOrgUnitContext(unitPosition)] : [],
                }),
                {
                  availableWidth,
                  direction: textDirection,
                  font: getEmployeeDisplayUiFontFamily(),
                  formatTag: (tag) =>
                    tag.date
                      ? `${tag.label} · ${format.dateTime(new Date(`${tag.date}T00:00:00Z`), {
                          day: "numeric",
                          month: "short",
                          timeZone: "UTC",
                          year: "numeric",
                        })}`
                      : tag.label,
                  lineGap: store.employeeDisplayLineGaps.editor,
                  locale: store.locale,
                  measureText: employeeDisplayTextMeasureEngine.measure,
                  measurementRevision,
                  textMode: "editor",
                },
              )
            : null;
          heights.set(
            row.key,
            employee
              ? getOrgEditorEmployeeRowHeightForVisualLayout(richLayout?.height ?? 0)
              : getOrgEditorEmployeeRowHeightForDisplayLines(
                  1,
                  store.employeeDisplayLineGaps.editor,
                ),
          );
          if (richLayout) layouts.set(row.key, richLayout);
          continue;
        }
        const tags = staffingSlotTagsById.get(row.staffingSlot.id) ?? [];
        const formattedTags = tags.map((tag) =>
          tag.date
            ? `${tag.label} · ${format.dateTime(new Date(`${tag.date}T00:00:00Z`), {
                day: "numeric",
                month: "short",
                timeZone: "UTC",
                year: "numeric",
              })}`
            : tag.label,
        );
        heights.set(
          row.key,
          getOrgEditorEmployeeRowHeightForTagLabels(
            tags.map((tag) => tag.label),
            availableWidth,
            tags.map((tag, index) => formattedTags[index]?.slice(tag.label.length) ?? ""),
          ),
        );
      }
      geometryByUnitId.set(unit.id, { heights, layouts, orderedRows });
    }
    return geometryByUnitId;
  }, [
    displayUnits,
    employeeById,
    format,
    measurementRevision,
    staffingSlotTagsById,
    store.employeeDisplayFormats.editor,
    store.employeeDisplayLineGaps.editor,
    store.employeeFieldDefinitions,
    store.locale,
    t,
    tagOrder,
    textDirection,
    viewSettings.groupByTag,
  ]);
  const unitTagGeometry = useMemo(() => {
    const summaryByUnitId = new Map<OrgEditorUnitId, OrgEditorUnitTagSummary[]>();
    const footerHeightByUnitId = new Map<OrgEditorUnitId, number>();
    for (const unit of displayUnits) {
      const summary = buildOrgEditorUnitTagSummary(unit, employeeById, tagOrder);
      const footerHeight =
        unit.collapsed || !viewSettings.showTagCloud
          ? 0
          : getOrgEditorUnitTagFooterHeight(summary, getOrgEditorUnitWidth(unit) - 16);
      summaryByUnitId.set(unit.id, summary);
      footerHeightByUnitId.set(unit.id, footerHeight);
    }
    return { footerHeightByUnitId, summaryByUnitId };
  }, [displayUnits, employeeById, tagOrder, viewSettings.showTagCloud]);
  const { summaryByUnitId: unitTagSummaryByUnitId } = unitTagGeometry;
  const [unitGeometryRevision, setUnitGeometryRevision] = useState(0);
  useLayoutEffect(() => {
    for (const [unitId, geometry] of employeeRowGeometryByUnitId) {
      setOrgEditorUnitRowHeights(unitId, geometry.heights, geometry.orderedRows);
    }
    for (const [unitId, height] of unitTagGeometry.footerHeightByUnitId) {
      setOrgEditorUnitTagFooterHeight(unitId, height);
    }
    setUnitGeometryRevision((revision) => revision + 1);
  }, [employeeRowGeometryByUnitId, unitTagGeometry]);
  const unitById = useMemo(
    () => new Map(displayUnits.map((unit) => [unit.id, unit] as const)),
    [displayUnits],
  );
  const primaryRootUnit = useMemo(
    () => getPrimaryOrgEditorRootUnit(displayUnits, editor.layoutMode),
    [displayUnits, editor.layoutMode],
  );
  const hasCollapsedUnits = displayUnits.some((unit) => unit.collapsed);
  const toggleAllUnitsLabel = hasCollapsedUnits ? t("Expand all") : t("Collapse all");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const orgEditorSearchTokens = useMemo(
    () => getSearchTokens(deferredSearchQuery),
    [deferredSearchQuery],
  );
  const sourceIndex = useMemo<OrgEditorSourceIndex>(
    () => ({
      employeesById: employeeById,
    }),
    [employeeById],
  );
  const imageExportSource = useMemo<OrgEditorImageExportSource>(
    () => ({
      canvasElements: editor.canvasElements,
      customEmployeeFieldDefinitions: store.employeeFieldDefinitions,
      distributionEnabledUnitIds: distributionModeUnitIdSet,
      distributionUnitIdsByEmployeeId,
      employeeById,
      layoutMode: editor.layoutMode,
      sourceIndex,
      tagDefinitions: store.tagDefinitions,
      tagOrder,
      units: displayUnits,
      viewId: store.activeOrgViewId,
      viewSettings,
    }),
    [
      displayUnits,
      distributionModeUnitIdSet,
      distributionUnitIdsByEmployeeId,
      editor.canvasElements,
      editor.layoutMode,
      employeeById,
      sourceIndex,
      store.activeOrgViewId,
      store.employeeFieldDefinitions,
      store.tagDefinitions,
      tagOrder,
      viewSettings,
    ],
  );
  const orgEditorSearchResults = useMemo<OrgEditorSearchResult[]>(() => {
    if (!units || orgEditorSearchTokens.length === 0) return [];

    const unitResults: OrgEditorSearchResult[] = [];
    const employeeResults: OrgEditorSearchResult[] = [];
    const maxUnitResults = Math.min(12, ORG_EDITOR_SEARCH_RESULT_LIMIT);

    for (const unit of displayUnits) {
      if (unitResults.length >= maxUnitResults) break;

      const unitSearchText = normalizeSearchValue(getOrgEditorUnitDisplayName(unit));

      if (matchesSearchTokens(unitSearchText, orgEditorSearchTokens)) {
        unitResults.push({
          id: `unit:${unit.id}`,
          type: "unit",
          unit,
        });
      }
    }

    const maxEmployeeResults = ORG_EDITOR_SEARCH_RESULT_LIMIT - unitResults.length;

    for (const unit of displayUnits) {
      if (employeeResults.length >= maxEmployeeResults) break;

      for (const employeeId of unit.employeeIds) {
        if (employeeResults.length >= maxEmployeeResults) break;

        const employee = employeeById.get(employeeId);
        if (!employee) continue;

        const employeeSearchDocument = employeeSearchDocumentByEmployeeId.get(employeeId);
        const usernameSearchText = employee.username
          ? normalizeSearchValue(`@${employee.username}`)
          : "";
        const employeeSearchText = `${employeeSearchDocument?.searchText ?? ""} ${usernameSearchText}`;

        if (!matchesSearchTokens(employeeSearchText, orgEditorSearchTokens)) continue;

        employeeResults.push({
          employee,
          id: `employee:${unit.id}:${employee.id}`,
          type: "employee",
          unit,
        });
      }
    }

    return [...unitResults, ...employeeResults];
  }, [
    displayUnits,
    employeeById,
    employeeSearchDocumentByEmployeeId,
    orgEditorSearchTokens,
    units,
  ]);
  const employeeSummaryByUnitId = useMemo(
    () => buildOrgEditorUnitSummaryById(displayUnits),
    [displayUnits],
  );

  return {
    activeEditorStructure,
    availableEmployees,
    employeeUnitMembershipsByEmployeeId,
    employeeUnitContextsByEmployeeId,
    employeeById,
    employeeSearchDocumentByEmployeeId,
    positionOptions,
    tagOptions,
    staffingSlotTagsById,
    displayUnits,
    distributionModeUnitIdSet,
    distributionUnitIdsByEmployeeId,
    ordinaryUnitIdsByEmployeeId,
    employeeRowGeometryByUnitId,
    unitTagSummaryByUnitId,
    unitGeometryRevision,
    unitById,
    primaryRootUnit,
    hasCollapsedUnits,
    toggleAllUnitsLabel,
    sourceIndex,
    imageExportSource,
    orgEditorSearchResults,
    orgEditorSearchTokens,
    employeeSummaryByUnitId,
  };
}
export type EditorDisplay = ReturnType<typeof useEditorDisplay>;
