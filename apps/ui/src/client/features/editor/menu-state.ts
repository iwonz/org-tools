import type {
  EmployeeId,
  OrgEditorCanvasElementId,
  OrgEditorStaffingSlotId,
  OrgEditorUnitId,
} from "@org-tools/types";
import type { CanvasPoint, ScreenPoint } from "./primitives";

export type OrgEditorContextMenu =
  | {
      canvasPoint: CanvasPoint;
      screenPoint: ScreenPoint;
      type: "canvas";
    }
  | {
      canvasPoint: CanvasPoint;
      employeeId: EmployeeId;
      screenPoint: ScreenPoint;
      type: "employees";
      unitId: OrgEditorUnitId;
    }
  | {
      elementIds: OrgEditorCanvasElementId[];
      screenPoint: ScreenPoint;
      type: "elements";
    }
  | {
      staffingSlotId: OrgEditorStaffingSlotId;
      screenPoint: ScreenPoint;
      type: "staffingSlot";
      unitId: OrgEditorUnitId;
    }
  | {
      anchorUnitId: OrgEditorUnitId;
      canvasPoint: CanvasPoint;
      screenPoint: ScreenPoint;
      type: "units";
      unitIds: OrgEditorUnitId[];
    };
