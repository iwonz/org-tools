import type {
  Employee,
  EmployeeId,
  EmployeeTag,
  OrgEditorLayoutMode,
  OrgEditorStaffingSlotId,
  OrgEditorUnit,
  OrgEditorUnitId,
  OrgEditorViewSettings,
} from "@org-tools/types";
import { type CSSProperties, memo } from "react";
import {
  HiOutlineBuildingOffice2,
  HiOutlineDocumentText,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineShare,
  HiOutlineUserGroup,
  HiOutlineUserPlus,
  HiOutlineUsers,
} from "react-icons/hi2";
import { EmployeeAvatar } from "@/components/employee-avatar";
import { EmployeeDisplayContent } from "@/components/employee-card-list";
import { EmployeeTags } from "@/components/employee-tags";
import { TagSurface } from "@/components/tag-surface";
import { Button } from "@/components/ui/button";
import { UnitStatusBadge } from "@/components/unit-status-badge";
import { useCountText, useUiText } from "@/i18n/use-ui-text";
import {
  type createEditorDistributionConnection,
  getEditorEmployeeDistributionPresentation,
} from "@/lib/editor-distribution";
import type { EmployeeDisplayVisualLayout } from "@/lib/employee-display";
import { createOrgUnitContext } from "@/lib/employee-unit-contexts";
import { hierarchyPath } from "@/lib/modules/editor";
import {
  createOrgEditorSelectedItemKey,
  createOrgEditorUnitTagFooterLayout,
  findOrgEditorEmployeeRowIndex,
  formatOrgEditorUnitSummary,
  getOrgEditorEmployeeRowLayout,
  getOrgEditorEmployeeTextMaxWidth,
  getOrgEditorUnitBounds,
  getOrgEditorUnitDisplayName,
  getOrgEditorUnitHeight,
  getOrgEditorUnitWidth,
  ORG_EDITOR_EMPLOYEE_ROW_BORDER_RADIUS,
  ORG_EDITOR_EMPLOYEE_ROW_GAP,
  ORG_EDITOR_STAFFING_SLOT_SURFACE_FILL,
  ORG_EDITOR_STAFFING_SLOT_SURFACE_HOVER_FILL,
  ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING,
  ORG_EDITOR_UNIT_HEADER_HEIGHT,
  type OrgEditorUnitSummary,
  type OrgEditorUnitTagSummary,
} from "@/lib/org-editor";
import { recordOrgEditorPerformance } from "@/lib/org-editor-performance";
import { cn } from "@/lib/utils";
import { type CanvasRect, clamp, type ScreenPoint } from "./primitives";

export type OrgEditorConnectionEntry = {
  bounds: CanvasRect;
  parentUnit: OrgEditorUnit;
  unit: OrgEditorUnit;
};
type OrgEditorDistributionConnection = ReturnType<typeof createEditorDistributionConnection> & {
  targetUnitId: OrgEditorUnitId;
};
const EMPLOYEE_ROW_OVERSCAN = 8;
const EMPLOYEE_LIST_VIRTUALIZATION_THRESHOLD = 80;
export const canvasUiMetric = (name: string, fallback: number) =>
  `var(--org-editor-canvas-ui-${name}, ${fallback}px)`;

export const OrgEditorConnectionsLayer = memo(function OrgEditorConnectionsLayer({
  connectionDragPath,
  distributionConnections,
  distributionStyle,
  layoutMode,
  visibleConnections,
}: {
  connectionDragPath: string | null;
  distributionConnections: readonly OrgEditorDistributionConnection[];
  distributionStyle: CSSProperties | undefined;
  layoutMode: OrgEditorLayoutMode;
  visibleConnections: readonly Pick<OrgEditorConnectionEntry, "parentUnit" | "unit">[];
}) {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0 h-[8000px] w-[8000px] overflow-visible"
    >
      {visibleConnections.map(({ parentUnit, unit }) => (
        <path
          className="stroke-border"
          d={hierarchyPath(
            layoutMode,
            getOrgEditorUnitBounds(parentUnit),
            getOrgEditorUnitBounds(unit),
          )}
          fill="none"
          key={`${parentUnit.id}:${unit.id}`}
          strokeWidth={2}
        />
      ))}
      {distributionConnections.map((connection) => (
        <g
          className="editor-distribution-tone"
          style={distributionStyle}
          data-distribution-connection={connection.targetUnitId}
          key={connection.targetUnitId}
        >
          <path
            className="stroke-current"
            d={connection.path}
            fill="none"
            strokeLinecap="round"
            strokeWidth={2.5}
          />
          {connection.showEndpointMarker && (
            <circle
              className="fill-current stroke-card"
              cx={connection.end.x}
              cy={connection.end.y}
              r={4}
              strokeWidth={2}
            />
          )}
        </g>
      ))}
      {connectionDragPath && (
        <path
          className="stroke-primary"
          d={connectionDragPath}
          fill="none"
          strokeDasharray="8 8"
          strokeLinecap="round"
          strokeWidth={2.5}
        />
      )}
    </svg>
  );
});

export function OrgEditorEmployeeDragPreview({
  count,
  employee,
  point,
}: {
  count: number;
  employee: Employee | undefined;
  point: ScreenPoint;
}) {
  const t = useUiText();
  const countText = useCountText();
  return (
    <div
      className="pointer-events-none fixed z-50 flex max-w-72 -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-md border bg-background/90 px-2.5 py-2 text-sm text-foreground opacity-85 shadow-[0_8px_20px_-16px_rgb(0_0_0/0.55)] backdrop-blur"
      data-org-editor-employee-drag-preview
      style={{
        left: point.x,
        top: point.y,
      }}
    >
      {employee ? (
        <EmployeeAvatar className="size-7 text-[10px]" employee={employee} />
      ) : (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <HiOutlineUsers className="size-4" />
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate font-medium">
          {employee?.fullName ?? t("Employee unavailable")}
        </span>
        <span className="block text-xs text-muted-foreground">
          {count === 1
            ? t("Move Employee")
            : t("Moving: {count}", { count: countText("employees", { count }) })}
        </span>
      </span>
    </div>
  );
}

const ORG_EDITOR_STAFFING_SLOT_SURFACE_STYLE = {
  "--org-editor-staffing-slot-fill": ORG_EDITOR_STAFFING_SLOT_SURFACE_FILL,
  "--org-editor-staffing-slot-hover-fill": ORG_EDITOR_STAFFING_SLOT_SURFACE_HOVER_FILL,
} as CSSProperties;

function OrgEditorNode({
  canAddChild,
  canConnect,
  canEditNote,
  canEditUnit,
  employeeDisplayLayouts,
  employeeDisplayFormat,
  employeeDisplayLineGap,
  viewSettings,
  distributionStyles,
  distributionEnabledUnitIds,
  distributionUnitIdsByEmployeeId,
  placementUnitIdsByEmployeeId,
  employeeById,
  queryTokens,
  geometryRevision: _geometryRevision,
  isConnectionDropTarget,
  isCanvasArrowToolActive,
  isEmployeeDropTarget,
  layoutMode,
  onAddChild,
  onEditUnit,
  onOpenNote,
  onOpenEmployeePlacements,
  onConnectionPointerDown,
  onEmployeeContextMenu,
  onEmployeePointerDown,
  onStaffingSlotContextMenu,
  onStaffingSlotPointerDown,
  onUnitContextMenu,
  onUnitDoubleClick,
  onUnitPointerDown,
  selectedItemKeySet,
  staffingSlotTagsById,
  summary,
  tagSummary,
  textDirection,
  unit,
  visibleWorldRect,
}: {
  canAddChild: boolean;
  canConnect: boolean;
  canEditNote: boolean;
  canEditUnit: boolean;
  employeeDisplayLayouts: ReadonlyMap<string, EmployeeDisplayVisualLayout>;
  employeeDisplayFormat: string;
  employeeDisplayLineGap: number;
  viewSettings: OrgEditorViewSettings;
  distributionStyles: {
    assigned: React.CSSProperties | undefined;
    sourceOnly: React.CSSProperties | undefined;
  };
  distributionEnabledUnitIds: ReadonlySet<OrgEditorUnitId>;
  distributionUnitIdsByEmployeeId: ReadonlyMap<EmployeeId, readonly OrgEditorUnitId[]>;
  placementUnitIdsByEmployeeId: ReadonlyMap<EmployeeId, readonly OrgEditorUnitId[]>;
  employeeById: ReadonlyMap<EmployeeId, Employee>;
  queryTokens: string[];
  geometryRevision: number;
  isConnectionDropTarget: boolean;
  isCanvasArrowToolActive: boolean;
  isEmployeeDropTarget: boolean;
  layoutMode: OrgEditorLayoutMode;
  onAddChild: (unitId: OrgEditorUnitId) => void;
  onEditUnit: (unit: OrgEditorUnit) => void;
  onOpenNote: (unit: OrgEditorUnit) => void;
  onOpenEmployeePlacements: (unitId: OrgEditorUnitId, employeeId: EmployeeId) => void;
  onConnectionPointerDown: (
    event: React.PointerEvent<HTMLButtonElement>,
    unit: OrgEditorUnit,
  ) => void;
  onEmployeePointerDown: (
    event: React.PointerEvent<HTMLButtonElement>,
    unit: OrgEditorUnit,
    employeeId: EmployeeId,
  ) => void;
  onEmployeeContextMenu: (
    event: React.MouseEvent<HTMLButtonElement>,
    unit: OrgEditorUnit,
    employeeId: EmployeeId,
  ) => void;
  onStaffingSlotContextMenu: (
    event: React.MouseEvent<HTMLButtonElement>,
    unit: OrgEditorUnit,
    staffingSlotId: OrgEditorStaffingSlotId,
  ) => void;
  onStaffingSlotPointerDown: (
    event: React.PointerEvent<HTMLButtonElement>,
    unit: OrgEditorUnit,
    staffingSlotId: OrgEditorStaffingSlotId,
  ) => void;
  onUnitContextMenu: (event: React.MouseEvent<HTMLFieldSetElement>, unit: OrgEditorUnit) => void;
  onUnitDoubleClick: (event: React.MouseEvent<HTMLFieldSetElement>, unit: OrgEditorUnit) => void;
  onUnitPointerDown: (event: React.PointerEvent<HTMLFieldSetElement>, unit: OrgEditorUnit) => void;
  selectedItemKeySet: ReadonlySet<string>;
  staffingSlotTagsById: ReadonlyMap<OrgEditorStaffingSlotId, EmployeeTag[]>;
  summary: OrgEditorUnitSummary;
  tagSummary: OrgEditorUnitTagSummary[];
  textDirection: "ltr" | "rtl";
  unit: OrgEditorUnit;
  visibleWorldRect: CanvasRect;
}) {
  recordOrgEditorPerformance("unitRenders");
  const t = useUiText();
  const countText = useCountText();
  const summaryLines = formatOrgEditorUnitSummary(summary, {
    formatCount: (key, count) => countText(key, { count }),
    inUnitLabel: t("In Unit"),
    totalLabel: t("Total summary"),
  });
  const selected = selectedItemKeySet.has(
    createOrgEditorSelectedItemKey({ type: "unit", unitId: unit.id }),
  );
  const unitHeight = getOrgEditorUnitHeight(unit);
  const unitWidth = getOrgEditorUnitWidth(unit);
  const employeeRowLayout = getOrgEditorEmployeeRowLayout(unit);
  const visibleRows = employeeRowLayout.rows;
  const tagFooterLayout =
    unit.collapsed || !viewSettings.showTagCloud
      ? { chips: [], height: 0, rowCount: 0 }
      : createOrgEditorUnitTagFooterLayout(tagSummary, unitWidth - 16);
  const tagFooterHeight = tagFooterLayout.height;
  const shouldRenderEmployeeList = !unit.collapsed || visibleRows.length > 0;
  const employeeListHeight = Math.max(
    0,
    unitHeight - ORG_EDITOR_UNIT_HEADER_HEIGHT - tagFooterHeight,
  );
  const shouldVirtualizeEmployees =
    !unit.collapsed && visibleRows.length > EMPLOYEE_LIST_VIRTUALIZATION_THRESHOLD;
  const visibleListTop =
    visibleWorldRect.y -
    unit.y -
    ORG_EDITOR_UNIT_HEADER_HEIGHT -
    ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING;
  const visibleListBottom =
    visibleWorldRect.y +
    visibleWorldRect.height -
    unit.y -
    ORG_EDITOR_UNIT_HEADER_HEIGHT -
    ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING;
  const firstVisibleEmployeeIndex = shouldVirtualizeEmployees
    ? clamp(
        findOrgEditorEmployeeRowIndex(employeeRowLayout, visibleListTop) - EMPLOYEE_ROW_OVERSCAN,
        0,
        visibleRows.length,
      )
    : 0;
  const lastVisibleEmployeeIndex = shouldVirtualizeEmployees
    ? clamp(
        findOrgEditorEmployeeRowIndex(employeeRowLayout, visibleListBottom) +
          1 +
          EMPLOYEE_ROW_OVERSCAN,
        firstVisibleEmployeeIndex,
        visibleRows.length,
      )
    : visibleRows.length;
  const renderedEmployeeRows = visibleRows
    .slice(firstVisibleEmployeeIndex, lastVisibleEmployeeIndex)
    .map((row, index) => ({
      row,
      index: firstVisibleEmployeeIndex + index,
    }));

  return (
    <fieldset
      aria-label={t("Canvas Unit {name}", { name: getOrgEditorUnitDisplayName(unit) })}
      className={cn(
        "group absolute flex min-w-0 select-none flex-col rounded-lg border bg-card p-0 text-card-foreground transition-colors",
        selected ? "!border-signal" : "border-border",
        isConnectionDropTarget && "border-signal bg-accent/45 ring-2 ring-signal/25",
        isEmployeeDropTarget && "border-signal bg-accent/45 ring-2 ring-signal/25",
      )}
      data-org-editor-unit-id={unit.id}
      data-org-editor-rendered-employee-count={renderedEmployeeRows.length}
      data-org-editor-total-employee-count={visibleRows.length}
      dir={textDirection}
      onContextMenu={(event) => onUnitContextMenu(event, unit)}
      onDoubleClick={(event) => onUnitDoubleClick(event, unit)}
      onPointerDown={(event) => onUnitPointerDown(event, unit)}
      style={{
        height: unitHeight,
        left: unit.x,
        top: unit.y,
        width: unitWidth,
      }}
    >
      {canConnect && (
        <Button
          aria-label={t("Drag Unit connection")}
          className={cn(
            "absolute z-20 size-5 cursor-crosshair rounded-full bg-background/95 p-0 opacity-0 backdrop-blur transition-opacity hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100",
            layoutMode === "leftRight"
              ? "-left-2.5 top-1/2 -translate-y-1/2"
              : "-top-2.5 left-1/2 -translate-x-1/2",
            isCanvasArrowToolActive && "!pointer-events-none !opacity-0",
          )}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onConnectionPointerDown(event, unit);
          }}
          size="icon"
          title={t("Drag Unit connection")}
          type="button"
          variant="outline"
        >
          <span className="size-2 rounded-full bg-primary" />
        </Button>
      )}
      {canAddChild && (
        <Button
          aria-label={t("Add child Unit")}
          className={cn(
            "absolute z-10 size-8 rounded-full bg-background/95 p-0 opacity-0 backdrop-blur transition-opacity hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100",
            layoutMode === "leftRight"
              ? "-right-4 top-1/2 -translate-y-1/2"
              : "-bottom-4 left-1/2 -translate-x-1/2",
            isCanvasArrowToolActive && "!pointer-events-none !opacity-0",
          )}
          onClick={(event) => {
            event.stopPropagation();
            onAddChild(unit.id);
          }}
          onPointerDown={(event) => event.stopPropagation()}
          size="icon"
          title={t("Add child Unit")}
          type="button"
          variant="outline"
        >
          <HiOutlinePlus className="size-4" />
        </Button>
      )}
      {canEditNote && (
        <Button
          aria-label={t("Open Unit note for {name}", { name: unit.name })}
          className={cn(
            "absolute end-2 top-2 z-20 size-7 rounded-md border-0 p-0 shadow-none transition-[color,background-color,opacity]",
            unit.noteMarkdown.trim()
              ? "bg-signal/10 text-signal opacity-100 hover:bg-signal/15 hover:text-signal"
              : "pointer-events-none bg-transparent text-muted-foreground opacity-0 hover:bg-accent hover:text-foreground group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100",
            isCanvasArrowToolActive && "!pointer-events-none !opacity-0",
          )}
          data-demo-id="unit-note-action"
          data-note-active={unit.noteMarkdown.trim() ? "true" : "false"}
          onClick={(event) => {
            event.stopPropagation();
            onOpenNote(unit);
          }}
          onPointerDown={(event) => event.stopPropagation()}
          size="icon"
          type="button"
          variant="ghost"
        >
          <HiOutlineDocumentText className="size-4" />
        </Button>
      )}
      <div
        className="grid shrink-0 grid-rows-[32px_34px] gap-1.5 p-2"
        data-org-editor-unit-header
        style={{ height: ORG_EDITOR_UNIT_HEADER_HEIGHT }}
      >
        <div className="flex items-center gap-2 pe-16">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-background text-muted-foreground">
            <HiOutlineBuildingOffice2 className="size-4" />
          </span>
          <span
            className="min-w-0 flex-1 truncate text-sm font-medium"
            data-org-editor-unit-title={unit.id}
          >
            {unit.name}
          </span>
        </div>
        <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-muted-foreground">
          <span
            className="grid h-full min-w-0 flex-1 content-end leading-4"
            data-org-editor-unit-summary
          >
            {summaryLines.map((line) => (
              <span className="truncate" data-org-editor-unit-summary-line key={line}>
                {line}
              </span>
            ))}
          </span>
          <UnitStatusBadge
            className="rounded px-1.5 py-0.5 text-[9px]"
            membershipMode={unit.liveFilter === null ? "manual" : "live"}
          />
        </div>
      </div>
      {shouldRenderEmployeeList && (
        <div
          className={cn("px-2 pb-2", shouldVirtualizeEmployees ? "relative" : "grid")}
          style={
            shouldVirtualizeEmployees
              ? { height: employeeListHeight }
              : { rowGap: ORG_EDITOR_EMPLOYEE_ROW_GAP }
          }
        >
          {visibleRows.length === 0 ? (
            unit.liveFilter !== null ? (
              <div
                className="px-2 py-1 text-xs text-muted-foreground"
                data-demo-id="org-editor-empty-live-message"
              >
                {t("No Live filter matches")}
              </div>
            ) : canEditUnit ? (
              <Button
                className="h-8 justify-start px-2 text-xs font-normal"
                data-demo-id="org-editor-empty-manual-action"
                onClick={(event) => {
                  event.stopPropagation();
                  onEditUnit(unit);
                }}
                onPointerDown={(event) => event.stopPropagation()}
                type="button"
                variant="secondary"
              >
                <HiOutlinePencilSquare className="size-4" />
                {t("Edit Unit")}
              </Button>
            ) : null
          ) : (
            renderedEmployeeRows.map(({ row, index: employeeIndex }) => {
              if (row.type === "staffingSlot") {
                const staffingSlot = row.staffingSlot;
                const positionSelected = selectedItemKeySet.has(
                  createOrgEditorSelectedItemKey({
                    staffingSlotId: staffingSlot.id,
                    type: "staffingSlot",
                    unitId: unit.id,
                  }),
                );
                const tags = staffingSlotTagsById.get(staffingSlot.id) ?? [];
                const staffingSlotName = staffingSlot.name ?? t("Staffing slot");
                return (
                  <div
                    className={cn(
                      "relative flex min-w-0 items-center overflow-hidden rounded-md outline-none transition-colors focus-within:ring-2 focus-within:ring-ring",
                      positionSelected
                        ? "bg-primary text-primary-foreground hover:bg-primary"
                        : "bg-[var(--org-editor-staffing-slot-fill)] hover:bg-[var(--org-editor-staffing-slot-hover-fill)]",
                    )}
                    data-org-editor-staffing-slot-row-container
                    data-selected={positionSelected ? "true" : "false"}
                    key={`${unit.id}:${staffingSlot.id}`}
                    style={{
                      ...ORG_EDITOR_STAFFING_SLOT_SURFACE_STYLE,
                      borderRadius: ORG_EDITOR_EMPLOYEE_ROW_BORDER_RADIUS,
                      height: employeeRowLayout.heights[employeeIndex],
                      ...(shouldVirtualizeEmployees
                        ? {
                            left: 8,
                            position: "absolute",
                            right: 8,
                            top:
                              ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING +
                              (employeeRowLayout.offsets[employeeIndex] ?? 0),
                          }
                        : {}),
                    }}
                  >
                    <button
                      aria-label={staffingSlotName}
                      className="flex h-full min-w-0 flex-1 items-center gap-2 overflow-hidden bg-[inherit] px-2 text-start text-xs outline-none hover:bg-[inherit]"
                      data-org-editor-staffing-slot-id={staffingSlot.id}
                      data-org-editor-staffing-slot-row
                      onContextMenu={(event) =>
                        onStaffingSlotContextMenu(event, unit, staffingSlot.id)
                      }
                      onPointerDown={(event) =>
                        onStaffingSlotPointerDown(event, unit, staffingSlot.id)
                      }
                      title={staffingSlotName}
                      type="button"
                    >
                      <span
                        aria-label={t("Staffing slot avatar")}
                        className="flex size-5 shrink-0 items-center justify-center rounded-full border border-dashed border-muted-foreground/55 bg-muted text-muted-foreground"
                        data-org-editor-staffing-slot-avatar
                        role="img"
                      >
                        <HiOutlineUserPlus className="size-3" />
                      </span>
                      <span className="flex h-full min-w-0 flex-1 flex-col justify-center overflow-hidden py-1 pe-1">
                        <span className="truncate">{staffingSlotName}</span>
                        <EmployeeTags
                          className={cn(
                            "mt-0.5",
                            positionSelected && "[&_span]:text-primary-foreground",
                          )}
                          compact
                          includeYear
                          tags={tags}
                          wrapWidth={getOrgEditorEmployeeTextMaxWidth(unitWidth)}
                        />
                      </span>
                    </button>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute inset-0 rounded-[inherit] border border-dashed border-muted-foreground/50",
                        positionSelected && "border-primary-foreground/70",
                      )}
                      data-org-editor-staffing-slot-outline
                    />
                  </div>
                );
              }
              const employeeId = row.employeeId;
              const employee = employeeById.get(employeeId);
              const employeeSelected = selectedItemKeySet.has(
                createOrgEditorSelectedItemKey({
                  employeeId,
                  type: "employee",
                  unitId: unit.id,
                }),
              );
              const isBoss = unit.bossEmployeeId === employeeId;
              const placementUnitCount = placementUnitIdsByEmployeeId.get(employeeId)?.length ?? 0;
              const distributionPresentation = getEditorEmployeeDistributionPresentation({
                distributionEnabledUnitIds,
                employeeId,
                sourceUnitId: unit.id,
                unitIdsByEmployeeId: distributionUnitIdsByEmployeeId,
              });
              const distributionOtherUnitCount = distributionPresentation?.otherUnitCount ?? null;
              const distributionStatus = distributionPresentation?.status ?? null;
              const employeeName = employee?.fullName ?? t("Employee unavailable");
              const employeeUnitPosition = employee?.unitPositions.find(
                (unitPosition) => unitPosition.unitId === unit.id,
              );
              const employeeDisplayUnitContexts = employeeUnitPosition
                ? [createOrgUnitContext(employeeUnitPosition)]
                : [];
              const distributionLabel =
                distributionStatus === "assigned"
                  ? t("Distributed to {count} other Units", {
                      count: distributionOtherUnitCount ?? 0,
                    })
                  : distributionStatus === "sourceOnly"
                    ? t("Only in this Unit")
                    : null;

              return (
                <div
                  className={cn(
                    "flex min-w-0 items-center overflow-hidden rounded-md outline-none transition-colors hover:bg-accent focus-within:ring-2 focus-within:ring-ring",
                    distributionStatus && "editor-distribution-row",
                    employeeSelected &&
                      (distributionStatus
                        ? "ring-2 ring-inset ring-signal"
                        : "bg-primary text-primary-foreground hover:bg-primary"),
                  )}
                  data-org-editor-employee-row-container
                  data-selected={employeeSelected ? "true" : "false"}
                  key={`${unit.id}:${employeeId}`}
                  style={{
                    ...(distributionStatus ? distributionStyles[distributionStatus] : {}),
                    borderRadius: ORG_EDITOR_EMPLOYEE_ROW_BORDER_RADIUS,
                    height: employeeRowLayout.heights[employeeIndex],
                    ...(shouldVirtualizeEmployees
                      ? {
                          left: 8,
                          position: "absolute",
                          right: 8,
                          top:
                            ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING +
                            (employeeRowLayout.offsets[employeeIndex] ?? 0),
                        }
                      : {}),
                  }}
                >
                  <button
                    aria-label={
                      distributionLabel ? `${employeeName}. ${distributionLabel}` : employeeName
                    }
                    className={cn(
                      "flex h-full min-w-0 flex-1 items-center gap-2 overflow-hidden bg-[inherit] px-2 text-start text-xs outline-none hover:bg-[inherit]",
                      unit.liveFilter === null
                        ? "cursor-grab active:cursor-grabbing"
                        : "cursor-default",
                    )}
                    data-distribution-status={distributionStatus ?? "none"}
                    data-org-editor-employee-id={employeeId}
                    data-org-editor-employee-row
                    onContextMenu={(event) => onEmployeeContextMenu(event, unit, employeeId)}
                    onPointerDown={(event) => onEmployeePointerDown(event, unit, employeeId)}
                    title={employee?.fullName ?? t("Employee unavailable")}
                    type="button"
                  >
                    <span className="relative inline-flex shrink-0" data-org-editor-employee-avatar>
                      {employee ? (
                        <EmployeeAvatar
                          className={cn(
                            "size-5 text-[9px]",
                            isBoss && "ring-2 ring-signal ring-offset-1 ring-offset-background",
                          )}
                          employee={employee}
                        />
                      ) : (
                        <span
                          className={cn(
                            "flex size-5 items-center justify-center rounded-full bg-muted text-muted-foreground",
                            isBoss && "ring-2 ring-signal ring-offset-1 ring-offset-background",
                          )}
                        >
                          <HiOutlineUsers className="size-3" />
                        </span>
                      )}
                      {isBoss && (
                        <span className="absolute left-1/2 top-full inline-flex size-3.5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-signal text-[8px] font-semibold leading-none text-signal-foreground ring-1 ring-background">
                          <HiOutlineUserGroup className="size-2.5" />
                        </span>
                      )}
                    </span>
                    <span
                      className="flex h-full min-w-0 flex-1 flex-col justify-center overflow-hidden py-1 pe-1"
                      data-org-editor-employee-content
                    >
                      {employee ? (
                        <EmployeeDisplayContent
                          className={cn(
                            "w-full gap-0.5",
                            employeeSelected &&
                              !distributionStatus &&
                              "text-primary-foreground [&_a]:text-primary-foreground [&_[data-tag-color-surface]]:text-primary-foreground",
                          )}
                          compact
                          density="editor"
                          employee={employee}
                          format={employeeDisplayFormat}
                          lineGap={employeeDisplayLineGap}
                          interactiveLinks={false}
                          queryTokens={queryTokens}
                          unitContexts={employeeDisplayUnitContexts}
                          {...(employeeDisplayLayouts.has(row.key)
                            ? {
                                visualLayout: employeeDisplayLayouts.get(
                                  row.key,
                                ) as EmployeeDisplayVisualLayout,
                              }
                            : {})}
                          wrapWidth={getOrgEditorEmployeeTextMaxWidth(getOrgEditorUnitWidth(unit))}
                        />
                      ) : (
                        <span className="truncate">{employeeName}</span>
                      )}
                    </span>
                  </button>
                  {employee && placementUnitCount > 1 && (
                    <Button
                      aria-label={t("Show {name} in {count} Units", {
                        count: placementUnitCount,
                        name: employee.fullName,
                      })}
                      className={cn(
                        "me-1 size-7 shrink-0 border-0 bg-transparent p-0 text-muted-foreground shadow-none hover:bg-background/55 hover:text-foreground",
                        isCanvasArrowToolActive && "pointer-events-none opacity-0",
                      )}
                      disabled={isCanvasArrowToolActive}
                      data-demo-id="org-editor-employee-placements-action"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenEmployeePlacements(unit.id, employeeId);
                      }}
                      onContextMenu={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                      }}
                      onPointerDown={(event) => event.stopPropagation()}
                      size="icon"
                      type="button"
                      variant="ghost"
                    >
                      <HiOutlineShare className="size-4" />
                    </Button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
      {!unit.collapsed && tagSummary.length > 0 && (
        <div
          className="relative mt-auto shrink-0 rounded-b-[7px] bg-muted/45"
          data-org-editor-unit-tag-footer
          style={{ height: tagFooterHeight }}
        >
          {tagFooterLayout.chips.map((chip) => (
            <TagSurface
              className="absolute inline-flex max-w-full items-center whitespace-nowrap"
              color={chip.color}
              data-tag-label={chip.label}
              key={chip.id}
              style={{
                height: chip.height,
                left: chip.x,
                top: chip.y,
                width: chip.width,
              }}
            >
              {chip.lines.map((line) => (
                <span className="inline-flex min-w-0 whitespace-nowrap" key={line.id}>
                  {line.label && <span>{line.label}</span>}
                  {line.suffix && (
                    <span className="shrink-0 whitespace-pre opacity-70">{line.suffix}</span>
                  )}
                </span>
              ))}
            </TagSurface>
          ))}
        </div>
      )}
      {isEmployeeDropTarget && (
        <div
          className="pointer-events-none absolute inset-2 z-30 grid place-items-center rounded-md border-2 border-dashed border-signal bg-background/80 px-3 py-2 text-center text-xs font-medium text-signal backdrop-blur-sm"
          data-org-editor-employee-drop-area
        >
          {t("Move here")}
        </div>
      )}
    </fieldset>
  );
}

export const MemoizedOrgEditorNode = memo(
  OrgEditorNode,
  (previous: Parameters<typeof OrgEditorNode>[0], next: Parameters<typeof OrgEditorNode>[0]) =>
    previous.employeeDisplayFormat === next.employeeDisplayFormat &&
    previous.employeeDisplayLayouts === next.employeeDisplayLayouts &&
    previous.employeeDisplayLineGap === next.employeeDisplayLineGap &&
    previous.unit === next.unit &&
    previous.viewSettings === next.viewSettings &&
    previous.distributionStyles === next.distributionStyles &&
    previous.distributionEnabledUnitIds === next.distributionEnabledUnitIds &&
    previous.distributionUnitIdsByEmployeeId === next.distributionUnitIdsByEmployeeId &&
    previous.placementUnitIdsByEmployeeId === next.placementUnitIdsByEmployeeId &&
    previous.employeeById === next.employeeById &&
    previous.queryTokens === next.queryTokens &&
    previous.geometryRevision === next.geometryRevision &&
    previous.isConnectionDropTarget === next.isConnectionDropTarget &&
    previous.isCanvasArrowToolActive === next.isCanvasArrowToolActive &&
    previous.isEmployeeDropTarget === next.isEmployeeDropTarget &&
    previous.layoutMode === next.layoutMode &&
    previous.selectedItemKeySet === next.selectedItemKeySet &&
    previous.staffingSlotTagsById === next.staffingSlotTagsById &&
    previous.summary === next.summary &&
    previous.tagSummary === next.tagSummary &&
    previous.textDirection === next.textDirection &&
    previous.visibleWorldRect === next.visibleWorldRect,
);
