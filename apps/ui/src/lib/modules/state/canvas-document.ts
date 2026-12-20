import type {
  OrgEditorAnchorOwner,
  OrgEditorAnchorRef,
  OrgEditorArrowEndpointAttachment,
  OrgEditorAttachment,
  OrgEditorCanvasElement,
  OrgEditorInlineTypography,
  OrgEditorTextFormatRun,
  OrgEditorTypography,
} from "@org-tools/types";
import { isUuid } from "@/lib/employee-data";
import { isEmployeeId } from "@/lib/employee-id";
import {
  isFiniteOrgEditorCanvasNumber,
  isOrgEditorCanvasColor,
  isOrgEditorCanvasFont,
  isOrgEditorTextFormatRunSequence,
  normalizeOrgEditorRotation,
  normalizeOrgEditorTextFormatRuns,
  ORG_EDITOR_CANVAS_MAX_FONT_SIZE,
  ORG_EDITOR_CANVAS_MAX_RECT_SIZE,
  ORG_EDITOR_CANVAS_MAX_STROKE_WIDTH,
  ORG_EDITOR_CANVAS_MIN_FONT_SIZE,
  ORG_EDITOR_CANVAS_MIN_RECT_SIZE,
  ORG_EDITOR_CANVAS_TEXT_MAX_UTF8_BYTES,
  ORG_EDITOR_RECT_ANCHOR_IDS,
} from "@/lib/org-editor-canvas";
import { parseOrgEditorCanvasImageDataUrl } from "@/lib/org-editor-canvas-image";
import { hasExactKeys, isFiniteNumber, isRecord, isString } from "./document-guards";

const normalizeCanvasPoint = (value: unknown) => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ["x", "y"]) ||
    !isFiniteOrgEditorCanvasNumber(value.x) ||
    !isFiniteOrgEditorCanvasNumber(value.y)
  ) {
    return null;
  }
  return { x: value.x, y: value.y };
};

const normalizeCanvasAnchorOwner = (value: unknown): OrgEditorAnchorOwner | null => {
  if (!isRecord(value) || typeof value.type !== "string") return null;
  if (value.type === "unit" && hasExactKeys(value, ["type", "unitId"]) && isUuid(value.unitId)) {
    return { type: "unit", unitId: value.unitId };
  }
  if (
    value.type === "employee" &&
    hasExactKeys(value, ["employeeId", "type", "unitId"]) &&
    isEmployeeId(value.employeeId) &&
    isUuid(value.unitId)
  ) {
    return { employeeId: value.employeeId, type: "employee", unitId: value.unitId };
  }
  if (
    value.type === "staffingSlot" &&
    hasExactKeys(value, ["staffingSlotId", "type", "unitId"]) &&
    isUuid(value.staffingSlotId) &&
    isUuid(value.unitId)
  ) {
    return {
      staffingSlotId: value.staffingSlotId,
      type: "staffingSlot",
      unitId: value.unitId,
    };
  }
  if (
    value.type === "element" &&
    hasExactKeys(value, ["elementId", "type"]) &&
    isUuid(value.elementId)
  ) {
    return { elementId: value.elementId, type: "element" };
  }
  return null;
};

const normalizeCanvasAnchorRef = (value: unknown): OrgEditorAnchorRef | null => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ["anchorId", "owner"]) ||
    !isString(value.anchorId)
  ) {
    return null;
  }
  const owner = normalizeCanvasAnchorOwner(value.owner);
  return owner ? { anchorId: value.anchorId as OrgEditorAnchorRef["anchorId"], owner } : null;
};

const normalizeCanvasAttachment = (value: unknown): OrgEditorAttachment | null => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ["offset", "sourceAnchorId", "target"]) ||
    !(ORG_EDITOR_RECT_ANCHOR_IDS as readonly string[]).includes(value.sourceAnchorId as string)
  ) {
    return null;
  }
  const offset = normalizeCanvasPoint(value.offset);
  const target = normalizeCanvasAnchorRef(value.target);
  return offset && target
    ? {
        offset,
        sourceAnchorId: value.sourceAnchorId as OrgEditorAttachment["sourceAnchorId"],
        target,
      }
    : null;
};

const normalizeCanvasEndpointAttachment = (
  value: unknown,
): OrgEditorArrowEndpointAttachment | null => {
  if (!isRecord(value) || !hasExactKeys(value, ["offset", "target"])) return null;
  const offset = normalizeCanvasPoint(value.offset);
  const target = normalizeCanvasAnchorRef(value.target);
  return offset && target ? { offset, target } : null;
};

const normalizeCanvasTypography = (value: unknown): OrgEditorTypography | null => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, [
      "color",
      "fontFamily",
      "fontSize",
      "fontWeight",
      "horizontalAlign",
      "verticalAlign",
    ]) ||
    !isOrgEditorCanvasColor(value.color) ||
    !isOrgEditorCanvasFont(value.fontFamily) ||
    !isFiniteNumber(value.fontSize) ||
    value.fontSize < ORG_EDITOR_CANVAS_MIN_FONT_SIZE ||
    value.fontSize > ORG_EDITOR_CANVAS_MAX_FONT_SIZE ||
    ![400, 500, 700].includes(value.fontWeight as number) ||
    !["left", "center", "right"].includes(value.horizontalAlign as string) ||
    !["top", "middle", "bottom"].includes(value.verticalAlign as string)
  ) {
    return null;
  }
  return {
    color: value.color,
    fontFamily: value.fontFamily,
    fontSize: value.fontSize,
    fontWeight: value.fontWeight as OrgEditorTypography["fontWeight"],
    horizontalAlign: value.horizontalAlign as OrgEditorTypography["horizontalAlign"],
    verticalAlign: value.verticalAlign as OrgEditorTypography["verticalAlign"],
  };
};

const normalizeCanvasInlineTypography = (value: unknown): OrgEditorInlineTypography | null => {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ["color", "fontFamily", "fontSize", "fontWeight"]) ||
    !isOrgEditorCanvasColor(value.color) ||
    !isOrgEditorCanvasFont(value.fontFamily) ||
    !isFiniteNumber(value.fontSize) ||
    value.fontSize < ORG_EDITOR_CANVAS_MIN_FONT_SIZE ||
    value.fontSize > ORG_EDITOR_CANVAS_MAX_FONT_SIZE ||
    ![400, 500, 700].includes(value.fontWeight as number)
  ) {
    return null;
  }
  return {
    color: value.color,
    fontFamily: value.fontFamily,
    fontSize: value.fontSize,
    fontWeight: value.fontWeight as OrgEditorTypography["fontWeight"],
  };
};

const normalizeCanvasTextFormatRuns = (
  value: unknown,
  text: string,
  typography: OrgEditorTypography,
): OrgEditorTextFormatRun[] | null => {
  if (!Array.isArray(value)) return null;
  const formatRuns: OrgEditorTextFormatRun[] = [];
  for (const candidate of value) {
    if (
      !isRecord(candidate) ||
      !hasExactKeys(candidate, ["end", "start", "typography"]) ||
      !Number.isInteger(candidate.start) ||
      !Number.isInteger(candidate.end)
    ) {
      return null;
    }
    const runTypography = normalizeCanvasInlineTypography(candidate.typography);
    if (!runTypography) return null;
    formatRuns.push({
      end: candidate.end as number,
      start: candidate.start as number,
      typography: runTypography,
    });
  }
  if (!isOrgEditorTextFormatRunSequence(text, formatRuns)) return null;
  return normalizeOrgEditorTextFormatRuns(text, typography, formatRuns);
};

const normalizeCanvasRectBase = (value: Record<string, unknown>) => {
  if (
    !isUuid(value.id) ||
    !["aboveUnits", "behindUnits"].includes(value.layer as string) ||
    !isFiniteOrgEditorCanvasNumber(value.x) ||
    !isFiniteOrgEditorCanvasNumber(value.y) ||
    !isFiniteNumber(value.width) ||
    value.width < ORG_EDITOR_CANVAS_MIN_RECT_SIZE ||
    value.width > ORG_EDITOR_CANVAS_MAX_RECT_SIZE ||
    !isFiniteNumber(value.height) ||
    value.height < ORG_EDITOR_CANVAS_MIN_RECT_SIZE ||
    value.height > ORG_EDITOR_CANVAS_MAX_RECT_SIZE ||
    !isFiniteNumber(value.rotation)
  ) {
    return null;
  }
  const attachment = value.attachment === null ? null : normalizeCanvasAttachment(value.attachment);
  if (value.attachment !== null && !attachment) return null;
  return {
    attachment,
    height: value.height,
    id: value.id,
    layer: value.layer as "aboveUnits" | "behindUnits",
    rotation: normalizeOrgEditorRotation(value.rotation),
    width: value.width,
    x: value.x,
    y: value.y,
  };
};

export const normalizeCanvasElement = (value: unknown): OrgEditorCanvasElement | null => {
  if (!isRecord(value) || typeof value.type !== "string") return null;
  if (value.type === "text" || value.type === "sticker") {
    const precedingKeys = [
      "attachment",
      ...(value.type === "sticker" ? ["backgroundColor"] : []),
      "height",
      "id",
      "layer",
      "rotation",
      "text",
      "typography",
      "type",
      "width",
      "x",
      "y",
    ];
    const currentTextKeys = [...precedingKeys, "autoWidth", "fillColor", "fillMode", "formatRuns"];
    const currentStickerKeys = [...precedingKeys, "formatRuns"];
    const isPrecedingText = value.type === "text" && hasExactKeys(value, precedingKeys);
    const isCurrentText = value.type === "text" && hasExactKeys(value, currentTextKeys);
    const isPrecedingSticker = value.type === "sticker" && hasExactKeys(value, precedingKeys);
    const isCurrentSticker = value.type === "sticker" && hasExactKeys(value, currentStickerKeys);
    const hasExpectedKeys =
      value.type === "sticker"
        ? isPrecedingSticker || isCurrentSticker
        : isPrecedingText || isCurrentText;
    if (!hasExpectedKeys || !isString(value.text)) return null;
    if (new TextEncoder().encode(value.text).byteLength > ORG_EDITOR_CANVAS_TEXT_MAX_UTF8_BYTES) {
      return null;
    }
    const base = normalizeCanvasRectBase(value);
    const typography = normalizeCanvasTypography(value.typography);
    if (!base || !typography) return null;
    if (value.type === "sticker") {
      if (!isOrgEditorCanvasColor(value.backgroundColor)) return null;
      const formatRuns = isCurrentSticker
        ? normalizeCanvasTextFormatRuns(value.formatRuns, value.text, typography)
        : [];
      if (!formatRuns) return null;
      return {
        ...base,
        backgroundColor: value.backgroundColor,
        formatRuns,
        text: value.text,
        typography,
        type: "sticker",
      };
    }
    if (isPrecedingText) {
      return {
        ...base,
        autoWidth: false,
        fillColor: "amber",
        fillMode: "none",
        formatRuns: [],
        text: value.text,
        typography: { ...typography, verticalAlign: "top" },
        type: "text",
      };
    }
    if (
      typeof value.autoWidth !== "boolean" ||
      !["none", "block", "lines"].includes(value.fillMode as string) ||
      !isOrgEditorCanvasColor(value.fillColor)
    ) {
      return null;
    }
    const formatRuns = normalizeCanvasTextFormatRuns(value.formatRuns, value.text, typography);
    if (!formatRuns) return null;
    return {
      ...base,
      autoWidth: value.autoWidth,
      fillColor: value.fillColor,
      fillMode: value.fillMode as "block" | "lines" | "none",
      formatRuns,
      text: value.text,
      typography: { ...typography, verticalAlign: "top" },
      type: "text",
    };
  }
  if (value.type === "image") {
    if (
      !hasExactKeys(value, [
        "attachment",
        "dataUrl",
        "height",
        "id",
        "intrinsicHeight",
        "intrinsicWidth",
        "layer",
        "lockAspectRatio",
        "rotation",
        "type",
        "width",
        "x",
        "y",
      ]) ||
      !isString(value.dataUrl) ||
      typeof value.lockAspectRatio !== "boolean" ||
      !Number.isInteger(value.intrinsicWidth) ||
      !Number.isInteger(value.intrinsicHeight)
    ) {
      return null;
    }
    const base = normalizeCanvasRectBase(value);
    const source = parseOrgEditorCanvasImageDataUrl(value.dataUrl);
    if (
      !base ||
      !source ||
      source.width !== value.intrinsicWidth ||
      source.height !== value.intrinsicHeight
    ) {
      return null;
    }
    return {
      ...base,
      dataUrl: source.dataUrl,
      intrinsicHeight: source.height,
      intrinsicWidth: source.width,
      lockAspectRatio: value.lockAspectRatio,
      type: "image",
    };
  }
  if (value.type !== "arrow") return null;
  if (
    !hasExactKeys(value, [
      "dash",
      "end",
      "endControl",
      "endMarker",
      "id",
      "layer",
      "start",
      "startControl",
      "startMarker",
      "strokeColor",
      "strokeWidth",
      "type",
    ]) ||
    !isUuid(value.id) ||
    !["aboveUnits", "behindUnits"].includes(value.layer as string) ||
    !["solid", "dashed"].includes(value.dash as string) ||
    !["arrow", "none"].includes(value.startMarker as string) ||
    !["arrow", "none"].includes(value.endMarker as string) ||
    !isOrgEditorCanvasColor(value.strokeColor) ||
    !isFiniteNumber(value.strokeWidth) ||
    value.strokeWidth < 1 ||
    value.strokeWidth > ORG_EDITOR_CANVAS_MAX_STROKE_WIDTH
  ) {
    return null;
  }
  const normalizeEndpoint = (endpoint: unknown) => {
    if (
      !isRecord(endpoint) ||
      !hasExactKeys(endpoint, ["attachment", "x", "y"]) ||
      !isFiniteOrgEditorCanvasNumber(endpoint.x) ||
      !isFiniteOrgEditorCanvasNumber(endpoint.y)
    ) {
      return null;
    }
    const attachment =
      endpoint.attachment === null ? null : normalizeCanvasEndpointAttachment(endpoint.attachment);
    return endpoint.attachment !== null && !attachment
      ? null
      : { attachment, x: endpoint.x, y: endpoint.y };
  };
  const start = normalizeEndpoint(value.start);
  const end = normalizeEndpoint(value.end);
  const startControl = normalizeCanvasPoint(value.startControl);
  const endControl = normalizeCanvasPoint(value.endControl);
  if (!start || !end || !startControl || !endControl) return null;
  return {
    dash: value.dash as "dashed" | "solid",
    end,
    endControl,
    endMarker: value.endMarker as "arrow" | "none",
    id: value.id,
    layer: value.layer as "aboveUnits" | "behindUnits",
    start,
    startControl,
    startMarker: value.startMarker as "arrow" | "none",
    strokeColor: value.strokeColor,
    strokeWidth: value.strokeWidth,
    type: "arrow",
  };
};
