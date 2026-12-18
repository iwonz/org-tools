export type CanvasPoint = { x: number; y: number };
export type CanvasRect = { height: number; width: number; x: number; y: number };
export type ScreenPoint = { x: number; y: number };
export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);
