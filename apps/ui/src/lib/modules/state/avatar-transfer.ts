import type { AuthorizedEmployee } from "@org-tools/types";

type Row = Pick<AuthorizedEmployee, "id" | "avatarBase64Url">;

function visiblePhotos(source: readonly Row[]) {
  const photos = new Map<string, string>();
  for (const row of source) if (row.avatarBase64Url) photos.set(row.id, row.avatarBase64Url);
  return photos;
}

// Never infer retention from a missing field. Only explicit null placeholders may be filled.
export function restoreRetainedAvatars<T extends Row>(
  employees: T[],
  source: readonly Row[],
  retained?: readonly string[],
): T[] {
  if (!retained?.length) return employees;
  const photos = visiblePhotos(source);
  const pending = new Set(retained);
  if (pending.size !== retained.length) throw new SyntaxError();
  const result = employees.map((row) => {
    if (!pending.delete(row.id)) return row;
    const photo = photos.get(row.id);
    if (row.avatarBase64Url !== null || !photo) throw new SyntaxError();
    return { ...row, avatarBase64Url: photo };
  });
  if (pending.size) throw new SyntaxError();
  return result;
}

export function omitUnchangedAvatars<T extends Row>(
  employees: T[],
  source: readonly Row[],
  requested?: readonly string[],
) {
  const allowed = requested && new Set(requested);
  const photos = visiblePhotos(source);
  const ids: string[] = [];
  const rows = employees.map((row) => {
    if (
      !row.avatarBase64Url ||
      (allowed && !allowed.has(row.id)) ||
      photos.get(row.id) !== row.avatarBase64Url
    )
      return row;
    ids.push(row.id);
    return { ...row, avatarBase64Url: null };
  });
  return { employees: rows, retainedAvatarIds: ids.length ? ids : undefined };
}
