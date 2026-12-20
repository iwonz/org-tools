import type {
  AuthorizedOrganizationProjection,
  IncomingViewChange,
  OrgToolsViewDocument,
  ViewChange,
} from "@org-tools/types";

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
export function equalRows<T>(a: T[], b: T[]) {
  return a === b || (a.length === b.length && a.every((v, i) => same(v, b[i])));
}

export function sameView(a: OrgToolsViewDocument, b: OrgToolsViewDocument) {
  const x = a.structure,
    y = b.structure;
  return (
    a.id === b.id &&
    a.kind === b.kind &&
    a.createdAt === b.createdAt &&
    a.updatedAt === b.updatedAt &&
    a.name === b.name &&
    x.layoutMode === y.layoutMode &&
    same(x.settings, y.settings) &&
    equalRows(x.units, y.units) &&
    equalRows(x.canvasElements, y.canvasElements)
  );
}

function replacement<T extends { id: string }>(a: T[], b: T[]) {
  if (a.length !== b.length) return null;
  let index = -1;
  for (const [i, row] of b.entries()) {
    if (a[i]?.id !== row.id) return null;
    if (same(row, a[i])) continue;
    if (index !== -1) return null;
    index = i;
  }
  const row = b[index];
  return row ? { row, index } : null;
}

export function viewChange(
  before: OrgToolsViewDocument,
  after: OrgToolsViewDocument,
  viewIndex: number,
): ViewChange | null {
  const a = before.structure,
    b = after.structure;
  if (
    before.id !== after.id ||
    before.kind !== after.kind ||
    before.name !== after.name ||
    before.createdAt !== after.createdAt ||
    a.layoutMode !== b.layoutMode
  )
    return null;
  const target = { viewIndex, viewId: before.id, updatedAt: after.updatedAt };
  const units = equalRows(a.units, b.units);
  const canvas = equalRows(a.canvasElements, b.canvasElements);
  if (!same(a.settings, b.settings))
    return units && canvas ? { ...target, kind: "view.settings", settings: b.settings } : null;
  if (!units) {
    const edit = canvas && replacement(a.units, b.units);
    return edit ? { ...target, kind: "unit.update", ...edit } : null;
  }
  if (canvas) return null;
  const prev = a.canvasElements,
    next = b.canvasElements;
  if (prev.length === next.length + 1) {
    const index = prev.findIndex((v, i) => v.id !== next[i]?.id);
    const removed = prev[index];
    if (removed && next.every((row, i) => same(row, prev[i < index ? i : i + 1])))
      return { ...target, kind: "canvas.delete", index, id: removed.id };
    return null;
  }
  const edit = replacement(prev, next);
  return edit ? { ...target, kind: "canvas.update", ...edit } : null;
}

// Inbound values remain untrusted until the complete graph parser accepts them.
export function overlayView<D extends AuthorizedOrganizationProjection>(
  base: D,
  change: ViewChange,
): D;
export function overlayView(
  base: AuthorizedOrganizationProjection,
  change: IncomingViewChange,
): unknown;
export function overlayView(
  base: AuthorizedOrganizationProjection,
  change: IncomingViewChange,
): unknown {
  const view = base.views[change.viewIndex];
  if (!view || view.id !== change.viewId) throw new SyntaxError();
  const structure: Record<string, unknown> = { ...view.structure };
  if (change.kind === "view.settings") structure.settings = change.settings;
  else {
    const key = change.kind === "unit.update" ? "units" : "canvasElements";
    const rows: { id: string }[] = [...view.structure[key]];
    const id = change.kind === "canvas.delete" ? change.id : change.row.id;
    if (!rows[change.index] || rows[change.index]?.id !== id) throw new SyntaxError();
    if (change.kind === "canvas.delete") rows.splice(change.index, 1);
    else rows[change.index] = change.row;
    structure[key] = rows;
  }
  return {
    ...base,
    views: base.views.map((v, i) =>
      i === change.viewIndex ? { ...v, updatedAt: change.updatedAt, structure } : v,
    ),
  };
}
