import type {
  EmployeeId,
  OrgEditorAnchorRef,
  OrgEditorCanvasElement,
  OrgEditorCanvasPoint,
  OrgEditorSelectedItem,
  OrgEditorStaffingSlotId,
  OrgEditorUnit,
  OrgEditorUnitId,
  ViewId,
} from "@org-tools/types";
import { createUuid } from "@/lib/employee-data";
import {
  cloneOrgEditorCanvasElement,
  moveOrgEditorCanvasElement,
  remapOrgEditorAnchorRef,
} from "@/lib/org-editor-canvas";

export type OrgEditorClipboard = {
  canvasElements: OrgEditorCanvasElement[];
  employeeIds: EmployeeId[];
  resolvedEmployeeIdsByUnitId: Map<OrgEditorUnitId, EmployeeId[]>;
  sourceViewId: ViewId | null;
  token: string;
  units: OrgEditorUnit[];
};

export type OrgEditorClipboardController = {
  get: () => OrgEditorClipboard | null;
  set: (clipboard: OrgEditorClipboard | null) => void;
};

export const remapCanvasElementForPaste = (
  source: OrgEditorCanvasElement,
  unitIdMap: ReadonlyMap<string, string>,
  elementIdMap: ReadonlyMap<string, string>,
  preserveExternal: boolean,
  offset: OrgEditorCanvasPoint,
  staffingSlotIdMap: ReadonlyMap<string, string> = new Map(),
): OrgEditorCanvasElement => {
  const moved = moveOrgEditorCanvasElement(source, offset, (target) =>
    target.owner.type === "element"
      ? !elementIdMap.has(target.owner.elementId)
      : !unitIdMap.has(target.owner.unitId),
  );
  const id = elementIdMap.get(source.id) ?? createUuid();
  if (moved.type === "arrow") {
    const remapEndpoint = (endpoint: typeof moved.start) => {
      if (!endpoint.attachment) return endpoint;
      const target = remapOrgEditorAnchorRef(
        endpoint.attachment.target,
        unitIdMap,
        elementIdMap,
        preserveExternal,
        staffingSlotIdMap,
      );
      return {
        ...endpoint,
        attachment: target ? { ...endpoint.attachment, target } : null,
      };
    };
    return { ...moved, end: remapEndpoint(moved.end), id, start: remapEndpoint(moved.start) };
  }
  if (!moved.attachment) return { ...moved, id };
  const target = remapOrgEditorAnchorRef(
    moved.attachment.target,
    unitIdMap,
    elementIdMap,
    preserveExternal,
    staffingSlotIdMap,
  );
  return {
    ...moved,
    attachment: target ? { ...moved.attachment, target } : null,
    id,
  };
};

export const filterSelectedItemsForUnits = (
  selectedItems: OrgEditorSelectedItem[],
  units: OrgEditorUnit[],
  canvasElements: OrgEditorCanvasElement[],
) => {
  const unitById = new Map(units.map((unit) => [unit.id, unit]));
  const elementIds = new Set(canvasElements.map((element) => element.id));

  return selectedItems.filter((item) => {
    if (item.type === "element") return elementIds.has(item.elementId);
    const unit = unitById.get(item.unitId);
    if (!unit) return false;
    if (item.type === "unit") return true;
    if (item.type === "staffingSlot") {
      return unit.staffingSlots.some((position) => position.id === item.staffingSlotId);
    }
    return unit.liveFilter !== null || unit.employeeIds.includes(item.employeeId);
  });
};

export const getSelectionUnitIds = (selectedItems: OrgEditorSelectedItem[]) =>
  new Set(
    selectedItems.flatMap((item) => {
      if (item.type === "unit") return [item.unitId];

      return [];
    }),
  );

export const rekeyCanvasElementEmployee = (
  source: OrgEditorCanvasElement,
  previousEmployeeId: EmployeeId,
  nextEmployeeId: EmployeeId,
) => {
  const element = cloneOrgEditorCanvasElement(source);
  const rekeyAttachment = <Attachment extends { target: { owner: unknown } } | null>(
    attachment: Attachment,
  ): Attachment => {
    if (!attachment) return attachment;
    const owner = attachment.target.owner;
    if (
      typeof owner !== "object" ||
      owner === null ||
      !("type" in owner) ||
      owner.type !== "employee" ||
      !("employeeId" in owner) ||
      owner.employeeId !== previousEmployeeId
    ) {
      return attachment;
    }
    return {
      ...attachment,
      target: {
        ...attachment.target,
        owner: { ...owner, employeeId: nextEmployeeId },
      },
    } as Attachment;
  };
  if (element.type === "arrow") {
    return {
      ...element,
      end: { ...element.end, attachment: rekeyAttachment(element.end.attachment) },
      start: { ...element.start, attachment: rekeyAttachment(element.start.attachment) },
    };
  }
  return { ...element, attachment: rekeyAttachment(element.attachment) };
};

export const rekeyCanvasElementStaffingSlotUnit = (
  source: OrgEditorCanvasElement,
  previousUnitId: OrgEditorUnitId,
  nextUnitId: OrgEditorUnitId,
  staffingSlotId: OrgEditorStaffingSlotId,
) => {
  const element = cloneOrgEditorCanvasElement(source);
  const rekeyAttachment = <Attachment extends { target: OrgEditorAnchorRef } | null>(
    attachment: Attachment,
  ): Attachment => {
    if (
      attachment?.target.owner.type !== "staffingSlot" ||
      attachment.target.owner.unitId !== previousUnitId ||
      attachment.target.owner.staffingSlotId !== staffingSlotId
    ) {
      return attachment;
    }
    return {
      ...attachment,
      target: {
        ...attachment.target,
        owner: { staffingSlotId, type: "staffingSlot", unitId: nextUnitId },
      },
    } as Attachment;
  };
  if (element.type === "arrow") {
    return {
      ...element,
      end: { ...element.end, attachment: rekeyAttachment(element.end.attachment) },
      start: { ...element.start, attachment: rekeyAttachment(element.start.attachment) },
    };
  }
  return { ...element, attachment: rekeyAttachment(element.attachment) };
};
