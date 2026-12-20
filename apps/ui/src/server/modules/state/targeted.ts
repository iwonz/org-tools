import type { OrganizationDocument, UnitMove, ViewChange } from "@org-tools/types";
import type { PoolClient } from "pg";
import { singleEdit, viewChange } from "@/lib/modules/state";
import { storedDocument } from "./avatars";

async function persistViewChange(client: PoolClient, change: ViewChange, revision: number) {
  const view = ["views", String(change.viewIndex)];
  const path = [...view, "structure"];
  if (change.kind === "view.settings") path.push("settings");
  else path.push(change.kind === "unit.update" ? "units" : "canvasElements", String(change.index));
  const value =
    change.kind === "canvas.delete"
      ? null
      : JSON.stringify(change.kind === "view.settings" ? change.settings : change.row);
  const id =
    change.kind === "view.settings"
      ? null
      : change.kind === "canvas.delete"
        ? change.id
        : change.row.id;
  const updated = await client.query<{ cache_epoch: string }>(
    `UPDATE organization_documents
    SET organization_json=jsonb_set(
      CASE WHEN $2::jsonb IS NULL THEN organization_json #- $1::text[]
           ELSE jsonb_set(organization_json,$1::text[],$2::jsonb,true) END,
      $3::text[],to_jsonb($4::text),false),
      revision=$5,updated_at=clock_timestamp()
    WHERE singleton AND (organization_json #> $6::text[]) ->> 'id'=$7
      AND ($8::text IS NULL OR (organization_json #> $1::text[]) ->> 'id'=$8) RETURNING xmin::text AS cache_epoch`,
    [path, value, [...view, "updatedAt"], change.updatedAt, revision, view, change.viewId, id],
  );
  if (updated.rowCount !== 1) throw new Error("Stored View changed");
  return updated.rows[0]?.cache_epoch;
}

// Only parsed server documents reach this function. Always derive the storage index from
// the full document: an account's projection can contain a different number of rows.
export async function persistDocument(
  client: PoolClient,
  previous: OrganizationDocument,
  next: OrganizationDocument,
  revision: number,
  targeted: boolean,
) {
  const stored = storedDocument(next);
  const edit = targeted ? singleEdit(storedDocument(previous), stored) : null;
  if (edit?.collection === "views") {
    const before = previous.views[edit.index],
      after = next.views[edit.index];
    const change = before && after && viewChange(before, after, edit.index);
    if (change) return persistViewChange(client, change, revision);
  }
  if (edit) {
    const path = [edit.collection, String(edit.index)];
    const updated = await client.query<{ cache_epoch: string }>(
      `UPDATE organization_documents
       SET organization_json=jsonb_set(organization_json,$1::text[],$2::jsonb,false),
           revision=$3, updated_at=clock_timestamp()
       WHERE singleton AND (organization_json #> $1::text[]) ->> 'id'=$4 RETURNING xmin::text AS cache_epoch`,
      [path, JSON.stringify(edit.row), revision, edit.row.id],
    );
    if (updated.rowCount !== 1) throw new Error("Stored record changed");
    return updated.rows[0]?.cache_epoch;
  }
  const replaced = await client.query<{ cache_epoch: string }>(
    `UPDATE organization_documents
     SET organization_json = $1::jsonb, revision = $2, updated_at = clock_timestamp()
     WHERE singleton = TRUE RETURNING xmin::text AS cache_epoch`,
    [JSON.stringify(stored), revision],
  );
  return replaced.rows[0]?.cache_epoch;
}

// The fast path never accepts a caller-supplied JSON path or an entire Unit.
export async function moveUnit(client: PoolClient, move: UnitMove, revision: number) {
  const { viewIndex, unitIndex, viewId, unitId, x, y, updatedAt, viewUpdatedAt } = move;
  const view = ["views", String(viewIndex)];
  const unit = [...view, "structure", "units", String(unitIndex)];
  const changed = await client.query(
    `UPDATE organization_documents
     SET organization_json=jsonb_set(
       jsonb_set(organization_json,$1::text[],(organization_json #> $1::text[]) || $2::jsonb,false),
       $3::text[],to_jsonb($4::text),false),
       revision=$5, updated_at=clock_timestamp()
     WHERE singleton AND (organization_json #> $6::text[]) ->> 'id'=$7
       AND (organization_json #> $1::text[]) ->> 'id'=$8`,
    [
      unit,
      JSON.stringify({ x, y, updatedAt }),
      [...view, "updatedAt"],
      viewUpdatedAt,
      revision,
      view,
      viewId,
      unitId,
    ],
  );
  if (changed.rowCount !== 1) throw new SyntaxError();
}
