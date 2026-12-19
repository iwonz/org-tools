import type { OrganizationDocument, UnitMove } from "@org-tools/types";
import type { PoolClient } from "pg";
import { singleEdit } from "@/lib/modules/state";
import { storedDocument } from "./avatars";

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
  if (edit) {
    const path = [edit.collection, String(edit.index)];
    const updated = await client.query(
      `UPDATE organization_documents
       SET organization_json=jsonb_set(organization_json,$1::text[],$2::jsonb,false),
           revision=$3, updated_at=clock_timestamp()
       WHERE singleton AND (organization_json #> $1::text[]) ->> 'id'=$4`,
      [path, JSON.stringify(edit.row), revision, edit.row.id],
    );
    if (updated.rowCount !== 1) throw new Error("Stored record changed");
    return;
  }
  await client.query(
    `UPDATE organization_documents
     SET organization_json = $1::jsonb, revision = $2, updated_at = clock_timestamp()
     WHERE singleton = TRUE`,
    [JSON.stringify(stored), revision],
  );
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
