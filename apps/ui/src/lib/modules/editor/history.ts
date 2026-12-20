export type HistoryRow<T> = { index: number; before: T; after: T };

export function changedRows<T extends { id: string }>(
  before: T[],
  after: T[],
  clone: (v: T) => T,
): HistoryRow<T>[] | null {
  if (before === after) return [];
  if (before.length !== after.length) return null;
  const changes: HistoryRow<T>[] = [];
  for (const [index, value] of after.entries()) {
    const old = before[index];
    if (!old || old.id !== value.id) return null;
    if (old === value || JSON.stringify(old) === JSON.stringify(value)) continue;
    changes.push({ index, before: clone(old), after: clone(value) });
  }
  return changes;
}

export function replayRows<T extends { id: string }>(
  rows: T[],
  changes: HistoryRow<T>[],
  side: "before" | "after",
  clone: (v: T) => T,
) {
  if (!changes.length) return rows;
  const result = rows.slice();
  for (const change of changes) {
    const value = change[side];
    if (rows[change.index]?.id !== value.id)
      throw new Error("Editor history no longer matches the document");
    result[change.index] = clone(value);
  }
  return result;
}
