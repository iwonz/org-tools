import type {
  Employee,
  EmployeeId,
  EmployeeTag,
  EmployeeTagColor,
  OrgEditorCanvasViewport,
  OrgEditorEmployeePosition,
  OrgEditorLayoutMode,
  OrgEditorSelectedItem,
  OrgEditorStaffingSlot,
  OrgEditorStaffingSlotId,
  OrgEditorState,
  OrgEditorUnit,
  OrgEditorUnitId,
  OrgEditorViewSettings,
  TagId,
  Unit,
} from "@org-tools/types";
import { createUuid } from "@/lib/employee-data";
import {
  type EmployeeDisplayLine,
  type EmployeeDisplayVisualLayout,
  layoutEmployeeDisplayRichLines,
} from "@/lib/employee-display";
import {
  employeeDisplayTextMeasureEngine,
  getEmployeeDisplayUiFontFamily,
} from "@/lib/employee-display-measure";
import { layoutInlineSurfaces, TAG_SURFACE_METRICS } from "@/lib/tag-surface";

export const ORG_EDITOR_UNIT_MIN_WIDTH = 280;
export const ORG_EDITOR_UNIT_HEADER_HEIGHT = 88;
export const ORG_EDITOR_UNIT_BORDER_WIDTH = 1;
export const ORG_EDITOR_UNIT_BORDER_RADIUS = 8;
export const ORG_EDITOR_EMPLOYEE_ROW_HEIGHT = 48;
export const ORG_EDITOR_EMPLOYEE_AVATAR_SIZE = 20;
export const ORG_EDITOR_EMPLOYEE_CONTENT_GAP = 8;
export const ORG_EDITOR_EMPLOYEE_CONTENT_RIGHT_PADDING = 4;
export const ORG_EDITOR_EMPLOYEE_NAME_FONT_SIZE = 12;
export const ORG_EDITOR_EMPLOYEE_NAME_LINE_HEIGHT = 16;
export const ORG_EDITOR_EMPLOYEE_ROW_BORDER_RADIUS = 6;
export const ORG_EDITOR_EMPLOYEE_ROW_GAP = 4;
export const ORG_EDITOR_EMPLOYEE_ROW_HORIZONTAL_PADDING = 8;
export const ORG_EDITOR_STAFFING_SLOT_SURFACE_FILL = "rgba(244, 63, 94, 0.15)";
export const ORG_EDITOR_STAFFING_SLOT_SURFACE_HOVER_FILL = "rgba(244, 63, 94, 0.20)";
export const ORG_EDITOR_EMPLOYEE_TAG_STYLE = {
  fontSize: TAG_SURFACE_METRICS.fontSize,
  gap: TAG_SURFACE_METRICS.gap,
  height: TAG_SURFACE_METRICS.lineHeight + TAG_SURFACE_METRICS.verticalPadding * 2,
  horizontalPadding: TAG_SURFACE_METRICS.horizontalPadding,
  lineHeight: TAG_SURFACE_METRICS.lineHeight,
  radius: TAG_SURFACE_METRICS.radius,
  verticalPadding: TAG_SURFACE_METRICS.verticalPadding,
} as const;
export const ORG_EDITOR_EMPLOYEE_TAG_ROW_HEIGHT =
  ORG_EDITOR_EMPLOYEE_TAG_STYLE.height + ORG_EDITOR_EMPLOYEE_TAG_STYLE.gap;
export const ORG_EDITOR_EMPLOYEE_TAG_GAP = ORG_EDITOR_EMPLOYEE_TAG_STYLE.gap;
export const ORG_EDITOR_EMPLOYEE_CONTENT_VERTICAL_PADDING = 16;
export const ORG_EDITOR_UNIT_HORIZONTAL_GAP = 40;
export const ORG_EDITOR_UNIT_CONTENT_PADDING = 8;
export const ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING = 0;
export const ORG_EDITOR_UNIT_EMPLOYEE_LIST_BOTTOM_PADDING = ORG_EDITOR_UNIT_CONTENT_PADDING;
export const ORG_EDITOR_UNIT_EMPLOYEE_LIST_HORIZONTAL_PADDING = ORG_EDITOR_UNIT_CONTENT_PADDING;
export const ORG_EDITOR_UNIT_VERTICAL_PADDING =
  ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING + ORG_EDITOR_UNIT_EMPLOYEE_LIST_BOTTOM_PADDING;
export const ORG_EDITOR_UNIT_VERTICAL_GAP = 40;
export const ORG_EDITOR_UNIT_LAYER_GAP = 64;
export const ORG_EDITOR_UNIT_ROOT_GAP = 64;
export const ORG_EDITOR_UNIT_EMPTY_STATE_HEIGHT = 32;
export const ORG_EDITOR_UNIT_SUMMARY_LINE_HEIGHT = 16;
export const ORG_EDITOR_UNIT_MIN_HEIGHT =
  ORG_EDITOR_UNIT_HEADER_HEIGHT +
  ORG_EDITOR_UNIT_VERTICAL_PADDING +
  ORG_EDITOR_UNIT_EMPTY_STATE_HEIGHT;
export const ORG_EDITOR_UNIT_COLLAPSED_HEIGHT = ORG_EDITOR_UNIT_HEADER_HEIGHT;
export const ORG_EDITOR_UNIT_TAG_FOOTER_CHIP_HEIGHT = ORG_EDITOR_EMPLOYEE_TAG_STYLE.height;
export const ORG_EDITOR_UNIT_TAG_FOOTER_CHIP_HORIZONTAL_PADDING =
  ORG_EDITOR_EMPLOYEE_TAG_STYLE.horizontalPadding;
export const ORG_EDITOR_UNIT_TAG_FOOTER_LINE_HEIGHT = TAG_SURFACE_METRICS.lineHeight;
export const ORG_EDITOR_UNIT_TAG_FOOTER_PADDING = 8;
export const ORG_EDITOR_DEFAULT_LAYOUT_MODE: OrgEditorLayoutMode = "topDown";
export const ORG_EDITOR_GRID_SIZE = 24;
export const ORG_EDITOR_UNIT_NOTE_MAX_UTF8_BYTES = 64 * 1024;
export const ORG_EDITOR_GRID_MIN_SCREEN_SIZE = 24;
export const ORG_EDITOR_CANVAS_DEFAULT_VIEWPORT: OrgEditorCanvasViewport = {
  scale: 1,
  x: 0,
  y: 0,
};

export type OrgEditorUnitTreeNode = {
  children: OrgEditorUnitTreeNode[];
  unit: OrgEditorUnit;
};

export type OrgEditorSourceIndex = {
  employeesById: ReadonlyMap<EmployeeId, Employee>;
};

export type OrgEditorUnitSummary = {
  directEmployeeCount: number;
  directStaffingSlotCount: number;
  hasChildUnits: boolean;
  totalEmployeeCount: number;
  totalStaffingSlotCount: number;
};

export type OrgEditorUnitSummaryFormat = {
  formatCount: (key: "employees" | "staffingSlots", count: number) => string;
  inUnitLabel: string;
  totalLabel: string;
};

export const formatOrgEditorUnitSummary = (
  summary: OrgEditorUnitSummary,
  format: OrgEditorUnitSummaryFormat,
): string[] => {
  const formatCounts = (employeeCount: number, staffingSlotCount: number) =>
    [
      employeeCount > 0 ? format.formatCount("employees", employeeCount) : null,
      staffingSlotCount > 0 ? format.formatCount("staffingSlots", staffingSlotCount) : null,
    ]
      .filter((value): value is string => value !== null)
      .join(" · ");
  const direct = formatCounts(summary.directEmployeeCount, summary.directStaffingSlotCount);
  if (!summary.hasChildUnits) return direct ? [direct] : [];
  const total = formatCounts(summary.totalEmployeeCount, summary.totalStaffingSlotCount);

  return [
    total ? `${format.totalLabel}: ${total}` : null,
    direct ? `${format.inUnitLabel}: ${direct}` : null,
  ].filter((value): value is string => value !== null);
};

export const getOrgEditorUnitSummaryLineTops = (lineCount: number, unitY = 0): number[] => {
  const resolvedLineCount = Math.max(0, Math.floor(lineCount));
  const summaryBottom = unitY + ORG_EDITOR_UNIT_HEADER_HEIGHT - ORG_EDITOR_UNIT_CONTENT_PADDING;
  const firstLineTop = summaryBottom - resolvedLineCount * ORG_EDITOR_UNIT_SUMMARY_LINE_HEIGHT;

  return Array.from(
    { length: resolvedLineCount },
    (_, index) => firstLineTop + index * ORG_EDITOR_UNIT_SUMMARY_LINE_HEIGHT,
  );
};

export type OrgEditorUnitTagSummary = {
  color: EmployeeTagColor | null;
  count: number;
  label: string;
  tagId: TagId;
};

export type OrgEditorUnitRow =
  | { employeeId: EmployeeId; key: string; type: "employee" }
  | { key: string; staffingSlot: OrgEditorStaffingSlot; type: "staffingSlot" };

export const createOrgEditorEmployeeRowKey = (employeeId: EmployeeId) => `employee:${employeeId}`;
export const createOrgEditorStaffingSlotRowKey = (staffingSlotId: OrgEditorStaffingSlotId) =>
  `staffingSlot:${staffingSlotId}`;

const compareOrgEditorStaffingSlotsByNameAndId = (
  first: OrgEditorStaffingSlot,
  second: OrgEditorStaffingSlot,
) =>
  (first.name ?? "").localeCompare(second.name ?? "", "en-US", {
    numeric: true,
    sensitivity: "base",
  }) ||
  String(first.id).localeCompare(String(second.id), "en-US", {
    numeric: true,
    sensitivity: "base",
  });

export type OrgEditorUnitTagFooterLine = {
  id: string;
  label: string;
  suffix: string | null;
  width: number;
};

export type OrgEditorUnitTagFooterChipLayout = {
  color: EmployeeTagColor | null;
  count: number;
  id: string;
  height: number;
  label: string;
  lines: OrgEditorUnitTagFooterLine[];
  tagId: TagId;
  width: number;
  x: number;
  y: number;
};

export type OrgEditorUnitTagFooterLayout = {
  chips: OrgEditorUnitTagFooterChipLayout[];
  height: number;
  rowCount: number;
};

const measureTagSurfaceText = (value: string) =>
  employeeDisplayTextMeasureEngine.measure(value, {
    fontFamily: getEmployeeDisplayUiFontFamily(),
    fontSize: TAG_SURFACE_METRICS.fontSize,
    fontWeight: 400,
  });

export const snapOrgEditorCoordinate = (value: number) =>
  Math.round(value / ORG_EDITOR_GRID_SIZE) * ORG_EDITOR_GRID_SIZE;

export const snapOrgEditorPoint = <Point extends { x: number; y: number }>(
  point: Point,
): Point => ({
  ...point,
  x: snapOrgEditorCoordinate(point.x),
  y: snapOrgEditorCoordinate(point.y),
});

export const snapOrgEditorUnits = (units: OrgEditorUnit[]) =>
  units.map((unit) => snapOrgEditorPoint(unit));

export const getAdaptiveOrgEditorGridSize = (scale: number) => {
  const normalizedScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const minimumMultiplier =
    ORG_EDITOR_GRID_MIN_SCREEN_SIZE / (ORG_EDITOR_GRID_SIZE * normalizedScale);
  const multiplier = 2 ** Math.max(0, Math.ceil(Math.log2(minimumMultiplier)));

  return ORG_EDITOR_GRID_SIZE * multiplier;
};

export const createOrgEditorUnitId = () => createUuid();

export const normalizeOrgEditorUnitNoteMarkdown = (value: string): string | null => {
  const normalized = value.replace(/\r\n?/gu, "\n");
  if (new TextEncoder().encode(normalized).byteLength > ORG_EDITOR_UNIT_NOTE_MAX_UTF8_BYTES) {
    return null;
  }
  return normalized.trim() ? normalized : "";
};

export const normalizeOrgEditorStaffingSlotName = (value: string): string | null =>
  value.normalize("NFKC").trim().replace(/\s+/gu, " ") || null;

const employeeRowLayoutSourceByUnitId = new Map<
  OrgEditorUnitId,
  { heightByRowKey: ReadonlyMap<string, number>; orderedRows: readonly OrgEditorUnitRow[] }
>();
const tagFooterHeightByUnitId = new Map<OrgEditorUnitId, number>();

export const buildOrgEditorUnitTagSummary = (
  unit: Pick<OrgEditorUnit, "employeeIds">,
  employeeById: ReadonlyMap<EmployeeId, Employee>,
  tagOrder: readonly TagId[],
): OrgEditorUnitTagSummary[] => {
  const countByTagId = new Map<TagId, number>();
  const tagById = new Map<TagId, { color: EmployeeTagColor | null; label: string }>();
  for (const employeeId of new Set(unit.employeeIds)) {
    const seen = new Set<TagId>();
    for (const tag of employeeById.get(employeeId)?.tags ?? []) {
      if (!tag.tagId || seen.has(tag.tagId)) continue;
      seen.add(tag.tagId);
      countByTagId.set(tag.tagId, (countByTagId.get(tag.tagId) ?? 0) + 1);
      tagById.set(tag.tagId, { color: tag.color ?? null, label: tag.label });
    }
  }
  const orderByTagId = new Map(tagOrder.map((tagId, index) => [tagId, index]));
  return [...countByTagId]
    .map(([tagId, count]) => ({
      color: tagById.get(tagId)?.color ?? null,
      count,
      label: tagById.get(tagId)?.label ?? "",
      tagId,
    }))
    .sort(
      (first, second) =>
        (orderByTagId.get(first.tagId) ?? Number.MAX_SAFE_INTEGER) -
          (orderByTagId.get(second.tagId) ?? Number.MAX_SAFE_INTEGER) ||
        first.label.localeCompare(second.label),
    );
};

export const getOrgEditorUnitTagFooterHeight = (
  summaries: readonly OrgEditorUnitTagSummary[],
  availableWidth: number,
  measureText?: (value: string) => number,
) => createOrgEditorUnitTagFooterLayout(summaries, availableWidth, measureText).height;

export const createOrgEditorUnitTagFooterLayout = (
  summaries: readonly OrgEditorUnitTagSummary[],
  availableWidth: number,
  measureText: (value: string) => number = measureTagSurfaceText,
): OrgEditorUnitTagFooterLayout => {
  if (summaries.length === 0 || availableWidth <= 0) {
    return { chips: [], height: 0, rowCount: 0 };
  }
  const safeWidth = Math.max(1, availableWidth);
  const layout = layoutInlineSurfaces({
    availableWidth: safeWidth,
    measureText,
    suffixes: summaries.map((summary) => ` · ${summary.count}`),
    texts: summaries.map((summary) => summary.label),
  });
  const chips = layout.fragments.flatMap((fragment) => {
    const summary = summaries[fragment.itemIndex];
    if (!summary) return [];
    const suffixMatch = /^(.*?)(\s*·\s*\d+)$/u.exec(fragment.text);
    const label = suffixMatch?.[1] ?? fragment.text;
    const suffix = suffixMatch?.[2] ?? null;
    return [
      {
        color: summary.color,
        count: summary.count,
        height: fragment.height,
        id: `${summary.tagId}:${fragment.row}:${fragment.start}:${fragment.end}`,
        label: summary.label,
        lines: [
          {
            id: `${summary.tagId}:${fragment.row}:${fragment.start}:${fragment.end}:0`,
            label,
            suffix,
            width: Math.max(0, fragment.width - TAG_SURFACE_METRICS.horizontalPadding * 2),
          },
        ],
        tagId: summary.tagId,
        width: fragment.width,
        x: ORG_EDITOR_UNIT_TAG_FOOTER_PADDING + fragment.x,
        y: ORG_EDITOR_UNIT_TAG_FOOTER_PADDING + fragment.y,
      },
    ];
  });

  return {
    chips,
    height: layout.height + ORG_EDITOR_UNIT_TAG_FOOTER_PADDING * 2,
    rowCount: layout.rowCount,
  };
};

export const getOrgEditorUnitTagFooterChipWidth = (
  summary: Pick<OrgEditorUnitTagSummary, "count" | "label">,
  availableWidth: number,
) => {
  const layout = createOrgEditorUnitTagFooterLayout(
    [{ color: null, count: summary.count, label: summary.label, tagId: "" }],
    availableWidth,
  );
  return Math.max(0, ...layout.chips.map((chip) => chip.width));
};

export const setOrgEditorUnitTagFooterHeight = (unitId: OrgEditorUnitId, height: number): void => {
  tagFooterHeightByUnitId.set(unitId, height);
};

export const packOrgEditorTagLabels = (
  labels: readonly string[],
  availableWidth: number,
  suffixes?: readonly (string | null | undefined)[],
): number =>
  layoutInlineSurfaces({
    availableWidth,
    measureText: measureTagSurfaceText,
    ...(suffixes ? { suffixes } : {}),
    texts: labels,
  }).rowCount;

export const getOrgEditorTagChipWidth = (label: string, availableWidth: number) =>
  Math.min(
    availableWidth,
    Math.max(
      24,
      ORG_EDITOR_EMPLOYEE_TAG_STYLE.horizontalPadding * 2 + measureTagSurfaceText(label),
    ),
  );

export const getOrgEditorEmployeeRowHeightForTagLabels = (
  labels: readonly string[],
  availableWidth: number,
  suffixes?: readonly (string | null | undefined)[],
) =>
  ORG_EDITOR_EMPLOYEE_ROW_HEIGHT +
  Math.max(0, packOrgEditorTagLabels(labels, availableWidth, suffixes) - 1) *
    ORG_EDITOR_EMPLOYEE_TAG_ROW_HEIGHT;

export const getOrgEditorEmployeeRowHeightForDisplayLines = (lineCount: number, lineGap = 0) =>
  Math.max(
    ORG_EDITOR_EMPLOYEE_ROW_HEIGHT,
    Math.max(0, lineCount) * ORG_EDITOR_EMPLOYEE_NAME_LINE_HEIGHT +
      Math.max(0, lineCount - 1) * lineGap +
      ORG_EDITOR_EMPLOYEE_CONTENT_VERTICAL_PADDING,
  );

export const getOrgEditorEmployeeRowHeightForVisualLayout = (layoutHeight: number) =>
  Math.max(
    ORG_EDITOR_EMPLOYEE_ROW_HEIGHT,
    Math.max(0, layoutHeight) + ORG_EDITOR_EMPLOYEE_CONTENT_VERTICAL_PADDING,
  );

export const getOrgEditorEmployeeRichVisualLineCount = (
  lines: readonly EmployeeDisplayLine[],
  availableWidth: number,
  formatTag: (tag: EmployeeTag) => string = (tag) => tag.label,
) =>
  layoutEmployeeDisplayRichLines(lines, {
    availableWidth,
    formatTag,
    textMode: "editor",
  }).lines.length;

export const getOrgEditorEmployeeRowHeightForRichLines = (
  lines: readonly EmployeeDisplayLine[],
  availableWidth: number,
  formatTag?: (tag: EmployeeTag) => string,
  lineGap = 0,
) =>
  getOrgEditorEmployeeRowHeightForVisualLayout(
    layoutEmployeeDisplayRichLines(lines, {
      availableWidth,
      ...(formatTag ? { formatTag } : {}),
      lineGap,
      textMode: "editor",
    }).height,
  );

export const getOrgEditorEmployeeDisplayLineBaselines = ({
  employeeRowHeight,
  employeeRowOffset,
  lineCount,
  lineGap = 0,
  unitY,
}: {
  employeeRowHeight: number;
  employeeRowOffset: number;
  lineCount: number;
  lineGap?: number;
  unitY: number;
}) => {
  const rowTop =
    unitY +
    ORG_EDITOR_UNIT_BORDER_WIDTH +
    ORG_EDITOR_UNIT_HEADER_HEIGHT +
    ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING +
    employeeRowOffset;
  const contentHeight =
    lineCount * ORG_EDITOR_EMPLOYEE_NAME_LINE_HEIGHT + Math.max(0, lineCount - 1) * lineGap;
  const contentTop = rowTop + (employeeRowHeight - contentHeight) / 2;
  return Array.from(
    { length: lineCount },
    (_, index) =>
      contentTop +
      index * (ORG_EDITOR_EMPLOYEE_NAME_LINE_HEIGHT + lineGap) +
      (ORG_EDITOR_EMPLOYEE_NAME_LINE_HEIGHT + ORG_EDITOR_EMPLOYEE_NAME_FONT_SIZE) / 2 -
      1,
  );
};

export const getOrgEditorEmployeeDisplayVisualLineTops = ({
  employeeRowHeight,
  employeeRowOffset,
  layout,
  unitY,
}: {
  employeeRowHeight: number;
  employeeRowOffset: number;
  layout: Pick<EmployeeDisplayVisualLayout, "height" | "lines">;
  unitY: number;
}) => {
  const rowTop =
    unitY +
    ORG_EDITOR_UNIT_BORDER_WIDTH +
    ORG_EDITOR_UNIT_HEADER_HEIGHT +
    ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING +
    employeeRowOffset;
  const contentTop = rowTop + (employeeRowHeight - layout.height) / 2;
  return layout.lines.map((line) => contentTop + line.y);
};

export const getOrgEditorEmployeeTextMaxWidth = (unitWidth: number) =>
  Math.max(
    0,
    unitWidth -
      ORG_EDITOR_UNIT_BORDER_WIDTH * 2 -
      ORG_EDITOR_UNIT_EMPLOYEE_LIST_HORIZONTAL_PADDING * 2 -
      ORG_EDITOR_EMPLOYEE_ROW_HORIZONTAL_PADDING * 2 -
      ORG_EDITOR_EMPLOYEE_AVATAR_SIZE -
      ORG_EDITOR_EMPLOYEE_CONTENT_GAP -
      ORG_EDITOR_EMPLOYEE_CONTENT_RIGHT_PADDING,
  );

export const getOrgEditorEmployeeVisualGeometry = ({
  employeeRowHeight,
  employeeRowOffset,
  tagBlockHeight,
  tagRowCount,
  unitWidth,
  unitX,
  unitY,
}: {
  employeeRowHeight: number;
  employeeRowOffset: number;
  tagBlockHeight?: number;
  tagRowCount: number;
  unitWidth: number;
  unitX: number;
  unitY: number;
}) => {
  const rowTop =
    unitY +
    ORG_EDITOR_UNIT_BORDER_WIDTH +
    ORG_EDITOR_UNIT_HEADER_HEIGHT +
    ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING +
    employeeRowOffset;
  const avatarX =
    unitX +
    ORG_EDITOR_UNIT_BORDER_WIDTH +
    ORG_EDITOR_UNIT_EMPLOYEE_LIST_HORIZONTAL_PADDING +
    ORG_EDITOR_EMPLOYEE_ROW_HORIZONTAL_PADDING +
    ORG_EDITOR_EMPLOYEE_AVATAR_SIZE / 2;
  const textX =
    unitX +
    ORG_EDITOR_UNIT_BORDER_WIDTH +
    ORG_EDITOR_UNIT_EMPLOYEE_LIST_HORIZONTAL_PADDING +
    ORG_EDITOR_EMPLOYEE_ROW_HORIZONTAL_PADDING +
    ORG_EDITOR_EMPLOYEE_AVATAR_SIZE +
    ORG_EDITOR_EMPLOYEE_CONTENT_GAP;
  const resolvedTagBlockHeight =
    tagBlockHeight ??
    (tagRowCount === 0
      ? 0
      : tagRowCount * ORG_EDITOR_EMPLOYEE_TAG_STYLE.height +
        (tagRowCount - 1) * ORG_EDITOR_EMPLOYEE_TAG_STYLE.gap);
  const contentHeight =
    ORG_EDITOR_EMPLOYEE_NAME_LINE_HEIGHT +
    (resolvedTagBlockHeight === 0 ? 0 : 2 + resolvedTagBlockHeight);
  const contentTop = rowTop + (employeeRowHeight - contentHeight) / 2;

  return {
    avatarX,
    avatarY: rowTop + employeeRowHeight / 2,
    rowTop,
    tagY: contentTop + ORG_EDITOR_EMPLOYEE_NAME_LINE_HEIGHT + 2,
    textBaselineY:
      contentTop +
      (ORG_EDITOR_EMPLOYEE_NAME_LINE_HEIGHT + ORG_EDITOR_EMPLOYEE_NAME_FONT_SIZE) / 2 -
      1,
    textMaxWidth: getOrgEditorEmployeeTextMaxWidth(unitWidth),
    textX,
  };
};

export const getOrgEditorEmployeeRowSurfaceBounds = ({
  employeeRowHeight,
  employeeRowOffset,
  unit,
}: {
  employeeRowHeight: number;
  employeeRowOffset: number;
  unit: OrgEditorUnit;
}) => ({
  height: employeeRowHeight,
  width:
    getOrgEditorUnitWidth(unit) -
    ORG_EDITOR_UNIT_BORDER_WIDTH * 2 -
    ORG_EDITOR_UNIT_EMPLOYEE_LIST_HORIZONTAL_PADDING * 2,
  x: unit.x + ORG_EDITOR_UNIT_BORDER_WIDTH + ORG_EDITOR_UNIT_EMPLOYEE_LIST_HORIZONTAL_PADDING,
  y:
    unit.y +
    ORG_EDITOR_UNIT_BORDER_WIDTH +
    ORG_EDITOR_UNIT_HEADER_HEIGHT +
    ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING +
    employeeRowOffset,
});

export const setOrgEditorUnitEmployeeRowHeights = (
  unitId: OrgEditorUnitId,
  heights: ReadonlyMap<EmployeeId, number>,
  orderedEmployeeIds: readonly EmployeeId[],
): void => {
  employeeRowLayoutSourceByUnitId.set(unitId, {
    heightByRowKey: new Map(
      [...heights].map(([employeeId, height]) => [
        createOrgEditorEmployeeRowKey(employeeId),
        height,
      ]),
    ),
    orderedRows: orderedEmployeeIds.map((employeeId) => ({
      employeeId,
      key: createOrgEditorEmployeeRowKey(employeeId),
      type: "employee" as const,
    })),
  });
};

export const setOrgEditorUnitRowHeights = (
  unitId: OrgEditorUnitId,
  heights: ReadonlyMap<string, number>,
  orderedRows: readonly OrgEditorUnitRow[],
): void => {
  employeeRowLayoutSourceByUnitId.set(unitId, {
    heightByRowKey: new Map(heights),
    orderedRows: [...orderedRows],
  });
};

export type OrgEditorEmployeeRowLayout = {
  heights: number[];
  offsets: number[];
  rows: OrgEditorUnitRow[];
  totalHeight: number;
};

export const getOrgEditorEmployeeRowStackLayout = (heights: readonly number[]) => {
  const offsets: number[] = [];
  let totalHeight = 0;
  for (const [index, height] of heights.entries()) {
    if (index > 0) totalHeight += ORG_EDITOR_EMPLOYEE_ROW_GAP;
    offsets.push(totalHeight);
    totalHeight += height;
  }
  return { offsets, totalHeight };
};

export const getOrgEditorEmployeeRowLayout = (
  unit: Pick<
    OrgEditorUnit,
    "bossEmployeeId" | "collapsed" | "employeeIds" | "id" | "staffingSlots"
  >,
): OrgEditorEmployeeRowLayout => {
  const source = employeeRowLayoutSourceByUnitId.get(unit.id);
  const orderedRows = source?.orderedRows ?? [
    ...[...unit.staffingSlots]
      .sort(compareOrgEditorStaffingSlotsByNameAndId)
      .map((staffingSlot) => ({
        key: createOrgEditorStaffingSlotRowKey(staffingSlot.id),
        staffingSlot,
        type: "staffingSlot" as const,
      })),
    ...[...unit.employeeIds]
      .sort((first, second) => {
        if (first === unit.bossEmployeeId) return -1;
        if (second === unit.bossEmployeeId) return 1;
        return 0;
      })
      .map((employeeId) => ({
        employeeId,
        key: createOrgEditorEmployeeRowKey(employeeId),
        type: "employee" as const,
      })),
  ];
  const rows = unit.collapsed
    ? orderedRows
        .filter((row) => row.type === "employee" && row.employeeId === unit.bossEmployeeId)
        .slice(0, 1)
    : [...orderedRows];
  const heightByRowKey = source?.heightByRowKey;
  const heights = rows.map((row) => heightByRowKey?.get(row.key) ?? ORG_EDITOR_EMPLOYEE_ROW_HEIGHT);
  const { offsets, totalHeight } = getOrgEditorEmployeeRowStackLayout(heights);
  return { heights, offsets, rows, totalHeight };
};

export const findOrgEditorEmployeeRowIndex = (
  layout: OrgEditorEmployeeRowLayout,
  offset: number,
): number => {
  let low = 0;
  let high = layout.offsets.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const rowEnd = (layout.offsets[middle] ?? 0) + (layout.heights[middle] ?? 0);
    if (rowEnd < offset) low = middle + 1;
    else high = middle;
  }
  return low;
};

export const buildViewDisplayUnits = (
  units: readonly OrgEditorUnit[],
  liveMemberships: ReadonlyMap<OrgEditorUnitId, EmployeeId[]>,
  employees: ReadonlyMap<EmployeeId, Employee>,
  excludedTagIds: readonly TagId[] = [],
): OrgEditorUnit[] => {
  const excludedTags = new Set(excludedTagIds);
  const excludedEmployees = new Set<EmployeeId>();
  if (excludedTags.size) {
    for (const employee of employees.values()) {
      if (employee.tags.some((tag) => tag.tagId && excludedTags.has(tag.tagId))) {
        excludedEmployees.add(employee.id);
      }
    }
  }
  return units.map((unit) => {
    const members = unit.liveFilter ? (liveMemberships.get(unit.id) ?? []) : unit.employeeIds;
    if (excludedEmployees.size === 0) {
      return members === unit.employeeIds ? unit : { ...unit, employeeIds: members };
    }
    return {
      ...unit,
      bossEmployeeId:
        unit.bossEmployeeId && excludedEmployees.has(unit.bossEmployeeId)
          ? null
          : unit.bossEmployeeId,
      employeeIds: members.filter((id) => !excludedEmployees.has(id)),
      employeePositions: unit.employeePositions.filter((p) => !excludedEmployees.has(p.employeeId)),
    };
  });
};

export const createDefaultOrgEditorViewSettings = (): OrgEditorViewSettings => ({
  groupByTag: true,
  showTagCloud: true,
  distributedColor: "green",
  undistributedColor: "amber",
});

export const createDefaultOrgEditorState = (): OrgEditorState => {
  return {
    canvasElements: [],
    settings: createDefaultOrgEditorViewSettings(),
    distributionModeUnitIds: [],
    layoutMode: ORG_EDITOR_DEFAULT_LAYOUT_MODE,
    selectedItems: [],
    units: [],
    viewport: ORG_EDITOR_CANVAS_DEFAULT_VIEWPORT,
  };
};

export const createOrgEditorSelectedItemKey = (item: OrgEditorSelectedItem) =>
  item.type === "unit"
    ? `unit:${item.unitId}`
    : item.type === "employee"
      ? `employee:${item.unitId}:${item.employeeId}`
      : item.type === "staffingSlot"
        ? `staffingSlot:${item.unitId}:${item.staffingSlotId}`
        : `element:${item.elementId}`;

export const getOrgEditorUnitWidth = (unit: Pick<OrgEditorUnit, "name">) =>
  Math.max(ORG_EDITOR_UNIT_MIN_WIDTH, 124 + getOrgEditorUnitDisplayName(unit).length * 9);

export const getOrgEditorUnitVisibleEmployeeCount = (
  unit: Pick<OrgEditorUnit, "bossEmployeeId" | "collapsed" | "employeeIds" | "staffingSlots">,
) => {
  if (!unit.collapsed) return Math.max(1, unit.employeeIds.length + unit.staffingSlots.length);

  return unit.bossEmployeeId !== null && unit.employeeIds.includes(unit.bossEmployeeId) ? 1 : 0;
};

export const getOrgEditorUnitHeightForEmployeeRows = ({
  collapsed,
  employeeRowHeights,
}: {
  collapsed: boolean;
  employeeRowHeights: readonly number[];
}) => {
  if (collapsed && employeeRowHeights.length === 0) return ORG_EDITOR_UNIT_COLLAPSED_HEIGHT;

  return Math.max(
    collapsed ? ORG_EDITOR_UNIT_COLLAPSED_HEIGHT : ORG_EDITOR_UNIT_MIN_HEIGHT,
    ORG_EDITOR_UNIT_HEADER_HEIGHT +
      ORG_EDITOR_UNIT_VERTICAL_PADDING +
      getOrgEditorEmployeeRowStackLayout(employeeRowHeights).totalHeight,
  );
};

export const getOrgEditorUnitHeight = (
  unit: Pick<
    OrgEditorUnit,
    "bossEmployeeId" | "collapsed" | "employeeIds" | "id" | "staffingSlots"
  >,
) => {
  const rowLayout = getOrgEditorEmployeeRowLayout(unit);
  return (
    getOrgEditorUnitHeightForEmployeeRows({
      collapsed: unit.collapsed,
      employeeRowHeights: rowLayout.heights,
    }) + (unit.collapsed ? 0 : (tagFooterHeightByUnitId.get(unit.id) ?? 0))
  );
};

export const getOrgEditorUnitDisplayName = (unit: Pick<OrgEditorUnit, "name">) =>
  unit.name.trim() || "Untitled";

export const getOrgEditorUnitBounds = (unit: OrgEditorUnit) => ({
  height: getOrgEditorUnitHeight(unit),
  width: getOrgEditorUnitWidth(unit),
  x: unit.x,
  y: unit.y,
});

export const getOrgEditorEmployeeBounds = (unit: OrgEditorUnit, employeeIndex: number) => ({
  height:
    (getOrgEditorEmployeeRowLayout(unit).heights[employeeIndex] ?? ORG_EDITOR_EMPLOYEE_ROW_HEIGHT) -
    6,
  width: getOrgEditorUnitWidth(unit) - 28,
  x: unit.x + 14,
  y:
    unit.y +
    ORG_EDITOR_UNIT_HEADER_HEIGHT +
    ORG_EDITOR_UNIT_EMPLOYEE_LIST_TOP_PADDING +
    (getOrgEditorEmployeeRowLayout(unit).offsets[employeeIndex] ??
      employeeIndex * ORG_EDITOR_EMPLOYEE_ROW_HEIGHT),
});

export const getOrgEditorUnitRowBounds = getOrgEditorEmployeeBounds;

type MeasuredOrgEditorLayoutTree = {
  placements: Array<{
    center: number;
    depth: number;
    unit: OrgEditorUnit;
  }>;
  rootCenter: number;
  span: number;
};

export const layoutOrgEditorUnits = (
  units: OrgEditorUnit[],
  layoutMode: OrgEditorLayoutMode,
  origin?: { x: number; y: number },
) => {
  if (units.length === 0) return [];

  const unitBounds = units.map(getOrgEditorUnitBounds);
  const layoutOrigin = origin ?? {
    x: Math.min(...unitBounds.map((bounds) => bounds.x)),
    y: Math.min(...unitBounds.map((bounds) => bounds.y)),
  };
  const roots = buildOrgEditorUnitTree(units);
  const placements = new Map<OrgEditorUnitId, { center: number; depth: number }>();
  const maxHeightByDepth = new Map<number, number>();
  const maxWidthByDepth = new Map<number, number>();
  const breadthGap =
    layoutMode === "leftRight" ? ORG_EDITOR_UNIT_VERTICAL_GAP : ORG_EDITOR_UNIT_HORIZONTAL_GAP;

  const measureNode = (node: OrgEditorUnitTreeNode, depth: number): MeasuredOrgEditorLayoutTree => {
    const nodeHeight = getOrgEditorUnitHeight(node.unit);
    const nodeWidth = getOrgEditorUnitWidth(node.unit);
    const nodeBreadth = layoutMode === "leftRight" ? nodeHeight : nodeWidth;
    maxHeightByDepth.set(depth, Math.max(maxHeightByDepth.get(depth) ?? 0, nodeHeight));
    maxWidthByDepth.set(depth, Math.max(maxWidthByDepth.get(depth) ?? 0, nodeWidth));

    if (node.children.length === 0) {
      const rootCenter = nodeBreadth / 2;

      return {
        placements: [{ center: rootCenter, depth, unit: node.unit }],
        rootCenter,
        span: nodeBreadth,
      };
    }

    const measuredChildren = node.children.map((childNode) => measureNode(childNode, depth + 1));
    const childrenSpan =
      measuredChildren.reduce((span, measuredChild) => span + measuredChild.span, 0) +
      breadthGap * Math.max(0, measuredChildren.length - 1);
    let span = Math.max(nodeBreadth, childrenSpan);
    let childCursor = (span - childrenSpan) / 2;
    const childRootCenters: number[] = [];
    const placements: MeasuredOrgEditorLayoutTree["placements"] = [];

    for (const measuredChild of measuredChildren) {
      childRootCenters.push(measuredChild.rootCenter + childCursor);
      placements.push(
        ...measuredChild.placements.map((placement) => ({
          ...placement,
          center: placement.center + childCursor,
        })),
      );
      childCursor += measuredChild.span + breadthGap;
    }

    let rootCenter = (Math.min(...childRootCenters) + Math.max(...childRootCenters)) / 2;
    const rootLeft = rootCenter - nodeBreadth / 2;
    let rootRight = rootCenter + nodeBreadth / 2;

    if (rootLeft < 0) {
      const offset = -rootLeft;

      rootCenter += offset;
      rootRight += offset;
      span += offset;
      for (const placement of placements) {
        placement.center += offset;
      }
    }

    if (rootRight > span) {
      span = rootRight;
    }

    placements.push({ center: rootCenter, depth, unit: node.unit });

    return { placements, rootCenter, span };
  };

  let rootCursor = 0;
  for (const rootNode of roots) {
    const measuredRoot = measureNode(rootNode, 0);

    for (const placement of measuredRoot.placements) {
      placements.set(placement.unit.id, {
        center: placement.center + rootCursor,
        depth: placement.depth,
      });
    }

    rootCursor += measuredRoot.span + ORG_EDITOR_UNIT_ROOT_GAP;
  }

  const depthOffsets = new Map<number, number>();
  let currentDepthOffset = 0;
  const maxDepth = Math.max(...[...placements.values()].map((placement) => placement.depth));

  for (let depth = 0; depth <= maxDepth; depth += 1) {
    depthOffsets.set(depth, currentDepthOffset);
    currentDepthOffset +=
      (layoutMode === "leftRight"
        ? (maxWidthByDepth.get(depth) ?? ORG_EDITOR_UNIT_MIN_WIDTH)
        : (maxHeightByDepth.get(depth) ?? ORG_EDITOR_UNIT_MIN_HEIGHT)) + ORG_EDITOR_UNIT_LAYER_GAP;
  }

  const now = new Date().toISOString();

  return units.map((unit) => {
    const placement = placements.get(unit.id);
    if (!placement) return unit;

    if (layoutMode === "leftRight") {
      return snapOrgEditorPoint({
        ...unit,
        updatedAt: now,
        x: layoutOrigin.x + (depthOffsets.get(placement.depth) ?? 0),
        y: layoutOrigin.y + placement.center - getOrgEditorUnitHeight(unit) / 2,
      });
    }

    return snapOrgEditorPoint({
      ...unit,
      updatedAt: now,
      x: layoutOrigin.x + placement.center - getOrgEditorUnitWidth(unit) / 2,
      y: layoutOrigin.y + (depthOffsets.get(placement.depth) ?? 0),
    });
  });
};

export const isPointInsideRect = (
  point: { x: number; y: number },
  rect: { height: number; width: number; x: number; y: number },
) =>
  point.x >= rect.x &&
  point.x <= rect.x + rect.width &&
  point.y >= rect.y &&
  point.y <= rect.y + rect.height;

export const doRectsIntersect = (
  firstRect: { height: number; width: number; x: number; y: number },
  secondRect: { height: number; width: number; x: number; y: number },
) =>
  firstRect.x < secondRect.x + secondRect.width &&
  firstRect.x + firstRect.width > secondRect.x &&
  firstRect.y < secondRect.y + secondRect.height &&
  firstRect.y + firstRect.height > secondRect.y;

export const buildOrgEditorUnitTree = (units: OrgEditorUnit[]): OrgEditorUnitTreeNode[] => {
  const childrenByParentId = new Map<OrgEditorUnitId | null, OrgEditorUnit[]>();

  for (const unit of units) {
    const currentChildren = childrenByParentId.get(unit.parentId) ?? [];

    currentChildren.push(unit);
    childrenByParentId.set(unit.parentId, currentChildren);
  }

  for (const children of childrenByParentId.values()) {
    children.sort((firstUnit, secondUnit) => {
      const orderComparison = firstUnit.order - secondUnit.order;

      return orderComparison !== 0
        ? orderComparison
        : String(firstUnit.id).localeCompare(String(secondUnit.id));
    });
  }

  const buildNode = (
    unit: OrgEditorUnit,
    visitedUnitIds: Set<OrgEditorUnitId>,
  ): OrgEditorUnitTreeNode => {
    if (visitedUnitIds.has(unit.id)) {
      return { children: [], unit } satisfies OrgEditorUnitTreeNode;
    }

    const nextVisitedUnitIds = new Set(visitedUnitIds);
    nextVisitedUnitIds.add(unit.id);

    return {
      children: (childrenByParentId.get(unit.id) ?? []).map((childUnit) =>
        buildNode(childUnit, nextVisitedUnitIds),
      ),
      unit,
    } satisfies OrgEditorUnitTreeNode;
  };

  return (childrenByParentId.get(null) ?? []).map((unit) => buildNode(unit, new Set()));
};

export const buildOrgEditorUnitSummaryById = (units: OrgEditorUnit[]) => {
  const unitById = new Map(units.map((unit) => [unit.id, unit] as const));
  const childrenByParentId = new Map<OrgEditorUnitId | null, OrgEditorUnit[]>();
  const summaryByUnitId = new Map<OrgEditorUnitId, OrgEditorUnitSummary>();

  for (const unit of units) {
    const parentId = unit.parentId && unitById.has(unit.parentId) ? unit.parentId : null;
    const siblings = childrenByParentId.get(parentId) ?? [];

    siblings.push(unit);
    childrenByParentId.set(parentId, siblings);
  }

  const collectUnitSummary = (
    unit: OrgEditorUnit,
    visitedUnitIds: ReadonlySet<OrgEditorUnitId>,
  ) => {
    if (visitedUnitIds.has(unit.id)) {
      return { employeeIds: new Set<EmployeeId>(), staffingSlotCount: 0 };
    }

    const nextVisitedUnitIds = new Set(visitedUnitIds);
    nextVisitedUnitIds.add(unit.id);

    const ownUniqueEmployeeIds = new Set(unit.employeeIds);
    const totalEmployeeIds = new Set(ownUniqueEmployeeIds);
    let totalStaffingSlotCount = unit.staffingSlots.length;
    const childUnits = childrenByParentId.get(unit.id) ?? [];

    for (const childUnit of childUnits) {
      const childSummary = collectUnitSummary(childUnit, nextVisitedUnitIds);
      for (const employeeId of childSummary.employeeIds) {
        totalEmployeeIds.add(employeeId);
      }
      totalStaffingSlotCount += childSummary.staffingSlotCount;
    }

    summaryByUnitId.set(unit.id, {
      directEmployeeCount: ownUniqueEmployeeIds.size,
      directStaffingSlotCount: unit.staffingSlots.length,
      hasChildUnits: childUnits.length > 0,
      totalEmployeeCount: totalEmployeeIds.size,
      totalStaffingSlotCount,
    });

    return { employeeIds: totalEmployeeIds, staffingSlotCount: totalStaffingSlotCount };
  };

  for (const rootUnit of childrenByParentId.get(null) ?? []) {
    collectUnitSummary(rootUnit, new Set());
  }

  for (const unit of units) {
    if (!summaryByUnitId.has(unit.id)) {
      summaryByUnitId.set(unit.id, {
        directEmployeeCount: new Set(unit.employeeIds).size,
        directStaffingSlotCount: unit.staffingSlots.length,
        hasChildUnits: false,
        totalEmployeeCount: new Set(unit.employeeIds).size,
        totalStaffingSlotCount: unit.staffingSlots.length,
      });
    }
  }

  return summaryByUnitId;
};

export const getOrgEditorUnitDescendantIds = (units: OrgEditorUnit[], unitId: OrgEditorUnitId) => {
  const childrenByParentId = new Map<OrgEditorUnitId | null, OrgEditorUnit[]>();

  for (const unit of units) {
    const currentChildren = childrenByParentId.get(unit.parentId) ?? [];

    currentChildren.push(unit);
    childrenByParentId.set(unit.parentId, currentChildren);
  }

  const descendantIds: OrgEditorUnitId[] = [];
  const stack = [unitId];
  const visitedUnitIds = new Set<OrgEditorUnitId>();

  while (stack.length > 0) {
    const currentUnitId = stack.pop();

    if (!currentUnitId || visitedUnitIds.has(currentUnitId)) continue;

    visitedUnitIds.add(currentUnitId);
    descendantIds.push(currentUnitId);

    for (const childUnit of childrenByParentId.get(currentUnitId) ?? []) {
      stack.push(childUnit.id);
    }
  }

  return descendantIds;
};

export const sortOrgEditorEmployeeIds = ({
  bossEmployeeId,
  employeeById,
  employeeIds,
  groupByTag = false,
}: {
  groupByTag?: boolean;
  bossEmployeeId: EmployeeId | null;
  employeeById: ReadonlyMap<EmployeeId, Employee>;
  employeeIds: EmployeeId[];
}) =>
  [...employeeIds].sort((firstEmployeeId, secondEmployeeId) => {
    if (firstEmployeeId === bossEmployeeId) return -1;
    if (secondEmployeeId === bossEmployeeId) return 1;

    const firstEmployee = employeeById.get(firstEmployeeId);
    const secondEmployee = employeeById.get(secondEmployeeId);
    if (groupByTag) {
      const priority =
        (firstEmployee?.tagPriority ?? Number.MAX_SAFE_INTEGER) -
        (secondEmployee?.tagPriority ?? Number.MAX_SAFE_INTEGER);
      if (priority !== 0) return priority;
    }
    const nameCompare = (firstEmployee?.fullName ?? "").localeCompare(
      secondEmployee?.fullName ?? "",
      "en-US",
      { numeric: true, sensitivity: "base" },
    );

    return (
      nameCompare ||
      String(firstEmployeeId).localeCompare(String(secondEmployeeId), "en-US", {
        numeric: true,
        sensitivity: "base",
      })
    );
  });

export const getOrgEditorOrderedEmployeeIds = (
  unit: OrgEditorUnit,
  employeeById: ReadonlyMap<EmployeeId, Employee>,
  groupByTag: boolean,
) =>
  sortOrgEditorEmployeeIds({
    bossEmployeeId: unit.bossEmployeeId,
    employeeById,
    employeeIds: unit.employeeIds,
    groupByTag,
  });

export const getOrgEditorOrderedUnitRows = (
  unit: OrgEditorUnit,
  employeeById: ReadonlyMap<EmployeeId, Employee>,
  groupByTag: boolean,
  tagOrder: readonly TagId[] = [],
): OrgEditorUnitRow[] => {
  const tagRankById = new Map(tagOrder.map((tagId, index) => [tagId, index]));
  const staffingSlotRows: OrgEditorUnitRow[] = [...unit.staffingSlots]
    .sort((first, second) => {
      if (groupByTag) {
        const priority = (staffingSlot: OrgEditorStaffingSlot) =>
          staffingSlot.tags.reduce(
            (best, assignment) => Math.min(best, tagRankById.get(assignment.tagId) ?? best),
            Number.MAX_SAFE_INTEGER,
          );
        const priorityDifference = priority(first) - priority(second);
        if (priorityDifference !== 0) return priorityDifference;
      }
      return compareOrgEditorStaffingSlotsByNameAndId(first, second);
    })
    .map((staffingSlot) => ({
      key: createOrgEditorStaffingSlotRowKey(staffingSlot.id),
      staffingSlot,
      type: "staffingSlot" as const,
    }));
  const employeeRows: OrgEditorUnitRow[] = getOrgEditorOrderedEmployeeIds(
    unit,
    employeeById,
    groupByTag,
  ).map((employeeId) => ({
    employeeId,
    key: createOrgEditorEmployeeRowKey(employeeId),
    type: "employee" as const,
  }));

  return [...staffingSlotRows, ...employeeRows];
};

export const getOrgEditorEmployeePosition = (
  unit: Pick<OrgEditorUnit, "employeePositions">,
  employeeId: EmployeeId,
) =>
  unit.employeePositions.find((employeePosition) => employeePosition.employeeId === employeeId)
    ?.position ?? null;

export const getOrgEditorVisibleEmployeeIds = (
  unit: OrgEditorUnit,
  employeeById: ReadonlyMap<EmployeeId, Employee>,
  groupByTag: boolean,
) => {
  const orderedEmployeeIds = getOrgEditorOrderedEmployeeIds(unit, employeeById, groupByTag);

  if (!unit.collapsed) return orderedEmployeeIds;

  return orderedEmployeeIds.filter((employeeId) => employeeId === unit.bossEmployeeId).slice(0, 1);
};

export const getOrgEditorVisibleUnitRows = (
  unit: OrgEditorUnit,
  employeeById: ReadonlyMap<EmployeeId, Employee>,
  groupByTag: boolean,
  tagOrder: readonly TagId[] = [],
) => {
  const rows = getOrgEditorOrderedUnitRows(unit, employeeById, groupByTag, tagOrder);
  return unit.collapsed
    ? rows
        .filter((row) => row.type === "employee" && row.employeeId === unit.bossEmployeeId)
        .slice(0, 1)
    : rows;
};

export const createOrgEditorUnitFromScratch = ({
  bossEmployeeId = null,
  collapsed = false,
  employeeIds = [],
  employeePositions = [],
  id = createOrgEditorUnitId(),
  liveFilter = null,
  name,
  noteMarkdown = "",
  staffingSlots = [],
  order = 0,
  parentId = null,
  x,
  y,
}: {
  bossEmployeeId?: EmployeeId | null;
  collapsed?: boolean;
  employeeIds?: EmployeeId[];
  employeePositions?: OrgEditorEmployeePosition[];
  id?: OrgEditorUnitId;
  liveFilter?: OrgEditorUnit["liveFilter"];
  name: string;
  noteMarkdown?: string;
  staffingSlots?: OrgEditorStaffingSlot[];
  order?: number;
  parentId?: OrgEditorUnitId | null;
  x: number;
  y: number;
}): OrgEditorUnit => {
  const now = new Date().toISOString();
  const uniqueEmployeeIds = liveFilter === null ? [...new Set(employeeIds)] : [];
  const employeeIdSet = new Set(uniqueEmployeeIds);
  const employeePositionByEmployeeId = new Map<EmployeeId, OrgEditorEmployeePosition>();

  for (const employeePosition of employeePositions) {
    const position = employeePosition.position?.trim() || null;

    if (liveFilter === null && (!employeeIdSet.has(employeePosition.employeeId) || !position)) {
      continue;
    }
    employeePositionByEmployeeId.set(employeePosition.employeeId, {
      employeeId: employeePosition.employeeId,
      position,
    });
  }

  return {
    bossEmployeeId,
    collapsed,
    createdAt: now,
    employeeIds: uniqueEmployeeIds,
    employeePositions: [...employeePositionByEmployeeId.values()],
    id,
    liveFilter,
    name,
    noteMarkdown: normalizeOrgEditorUnitNoteMarkdown(noteMarkdown) ?? "",
    staffingSlots: staffingSlots.map((slot) => ({
      ...slot,
      name: slot.name === null ? null : normalizeOrgEditorStaffingSlotName(slot.name),
      tags: slot.tags.map((tag) => ({ ...tag })),
    })),
    order,
    parentId,
    updatedAt: now,
    x,
    y,
  };
};

export const createOrgEditorUnitsFromOrgUnit = ({
  employeesById,
  layoutMode = ORG_EDITOR_DEFAULT_LAYOUT_MODE,
  origin,
  rootUnit,
}: {
  employeesById?: ReadonlyMap<EmployeeId, Employee>;
  layoutMode?: OrgEditorLayoutMode;
  origin: { x: number; y: number };
  rootUnit: Unit;
}) => {
  const units: OrgEditorUnit[] = [];
  let rowIndex = 0;

  const visitUnit = (unit: Unit, depth: number, parentId: OrgEditorUnitId | null) => {
    const bossEmployeeId =
      unit.directEmployeeIds.find((employeeId) =>
        employeesById
          ?.get(employeeId)
          ?.unitPositions.some(
            (unitPosition) => unitPosition.unitId === unit.id && unitPosition.isBoss,
          ),
      ) ?? null;
    const editorUnit = createOrgEditorUnitFromScratch({
      bossEmployeeId,
      employeeIds: unit.directEmployeeIds,
      employeePositions: unit.directEmployeeIds.flatMap((employeeId) => {
        const position =
          employeesById
            ?.get(employeeId)
            ?.unitPositions.find((unitPosition) => unitPosition.unitId === unit.id)?.position ??
          null;

        return position ? [{ employeeId, position }] : [];
      }),
      name: unit.name,
      order: unit.order,
      parentId,
      x: origin.x + depth * 360,
      y: origin.y + rowIndex * 190,
    });

    rowIndex += 1;
    units.push(editorUnit);

    for (const childUnit of unit.children) {
      visitUnit(childUnit, depth + 1, editorUnit.id);
    }
  };

  visitUnit(rootUnit, 0, null);

  return layoutOrgEditorUnits(units, layoutMode, origin);
};
