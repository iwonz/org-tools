import type {
  AuthorizedOrganizationProjection,
  EditCollection,
  OrganizationDocument,
  OrgToolsViewDocument,
  RecordEdit,
  TargetedCommand,
  UnitMove,
} from "@org-tools/types";
import { equalRows, sameView, viewChange } from "./view-change";

export const editCollections = ["employees", "tags", "employeeFieldDefinitions", "views"] as const;
const same = (left: unknown, right: unknown) =>
  left === right || JSON.stringify(left) === JSON.stringify(right);

// Collection membership, ordering and non-row settings stay on the structural command path.
type ProjectedEdit = RecordEdit<AuthorizedOrganizationProjection[EditCollection][number]>;
export function singleEdit(
  before: OrganizationDocument,
  after: OrganizationDocument,
): RecordEdit | null;
export function singleEdit(
  before: AuthorizedOrganizationProjection,
  after: AuthorizedOrganizationProjection,
): ProjectedEdit | null;
export function singleEdit(
  before: AuthorizedOrganizationProjection,
  after: AuthorizedOrganizationProjection,
): ProjectedEdit | null {
  if (
    !same(before.employeeDisplayFormats, after.employeeDisplayFormats) ||
    !same(before.employeeDisplayLineGaps, after.employeeDisplayLineGaps)
  )
    return null;
  let edit: ProjectedEdit | null = null;
  for (const collection of editCollections) {
    const previous = before[collection],
      next = after[collection];
    if (previous === next) continue;
    if (previous.length !== next.length) return null;
    for (const [index, row] of next.entries()) {
      const old = previous[index];
      if (!old || old.id !== row.id) return null;
      if (old === row) continue;
      if (
        collection === "employees" &&
        "avatarBase64Url" in row &&
        row.avatarBase64Url &&
        "avatarBase64Url" in old &&
        old.avatarBase64Url === row.avatarBase64Url
      ) {
        const compact = { ...row, avatarBase64Url: null };
        if (same({ ...old, avatarBase64Url: null }, compact)) continue;
        if (edit) return null;
        edit = { collection, index, row: compact, retainAvatar: true };
      } else {
        if ("structure" in old && "structure" in row ? sameView(old, row) : same(old, row))
          continue;
        if (edit) return null;
        edit = { collection, index, row };
      }
    }
  }
  return edit;
}

// The server still parses the resulting document before authorizing a client edit.
export function overlayRecord<D extends AuthorizedOrganizationProjection>(
  base: D,
  edit: RecordEdit<{ id: string }>,
): D {
  const { collection, index } = edit;
  const previous = base[collection][index];
  if (!previous || previous.id !== edit.row.id) throw new SyntaxError();
  const rows: { id: string }[] = [...base[collection]];
  let row: { id: string; avatarBase64Url?: unknown } = edit.row;
  if (edit.retainAvatar) {
    if (
      collection !== "employees" ||
      !("avatarBase64Url" in row) ||
      row.avatarBase64Url !== null ||
      !("avatarBase64Url" in previous) ||
      !previous.avatarBase64Url
    )
      throw new SyntaxError();
    row = { ...row, avatarBase64Url: previous.avatarBase64Url };
  }
  rows[index] = row;
  return { ...base, [collection]: rows };
}

function singleMove(
  before: OrgToolsViewDocument,
  after: OrgToolsViewDocument,
  viewIndex: number,
): UnitMove | null {
  const { updatedAt: _, structure: prev, ...prevView } = before;
  const { updatedAt: viewUpdatedAt, structure: next, ...nextView } = after;
  const { units: oldUnits } = prev;
  const { units } = next;
  if (
    !same(prevView, nextView) ||
    prev.layoutMode !== next.layoutMode ||
    !same(prev.settings, next.settings) ||
    !equalRows(prev.canvasElements, next.canvasElements) ||
    oldUnits.length !== units.length
  )
    return null;
  let move: UnitMove | null = null;
  for (const [unitIndex, unit] of units.entries()) {
    const old = oldUnits[unitIndex];
    if (!old || old.id !== unit.id) return null;
    if (same(old, unit)) continue;
    const { x, y, updatedAt } = unit;
    if (move || (old.x === x && old.y === y) || !same({ ...old, x, y, updatedAt }, unit))
      return null;
    move = {
      viewIndex,
      viewId: after.id,
      unitIndex,
      unitId: unit.id,
      x,
      y,
      updatedAt,
      viewUpdatedAt,
    };
  }
  return move;
}

export function overlayMove(
  base: AuthorizedOrganizationProjection,
  move: UnitMove,
): AuthorizedOrganizationProjection {
  const view = base.views[move.viewIndex];
  const unit = view?.structure.units[move.unitIndex];
  if (!view || view.id !== move.viewId || !unit || unit.id !== move.unitId) throw new SyntaxError();
  const units = [...view.structure.units];
  units[move.unitIndex] = { ...unit, x: move.x, y: move.y, updatedAt: move.updatedAt };
  const views = [...base.views];
  views[move.viewIndex] = {
    ...view,
    updatedAt: move.viewUpdatedAt,
    structure: { ...view.structure, units },
  };
  return { ...base, views };
}

export function targetedCommand(
  before: OrganizationDocument,
  after: OrganizationDocument,
  baseline: {
    access: { isSuperAdmin: boolean };
    projection: AuthorizedOrganizationProjection;
    organizationRevision: number;
    securityRevision: number;
  },
): TargetedCommand | null {
  const edit = singleEdit(before, after);
  if (
    !edit ||
    !baseline.projection.views.some((v) => v.kind === "system") ||
    baseline.projection[edit.collection][edit.index]?.id !== edit.row.id
  )
    return null;
  const revisions = {
    expectedOrganizationRevision: baseline.organizationRevision,
    expectedSecurityRevision: baseline.securityRevision,
  };
  if (edit.collection === "views") {
    const prev = before.views[edit.index],
      next = after.views[edit.index];
    const move = baseline.access.isSuperAdmin && prev && next && singleMove(prev, next, edit.index);
    if (move) return { type: "organization.move", move, ...revisions };
    const change = prev && next && viewChange(prev, next, edit.index);
    if (change) return { type: "organization.view", change, ...revisions };
  }
  return { type: "organization.edit", edit, ...revisions };
}
