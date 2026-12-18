export const RESTORE_MEDIA_TYPE = "application/vnd.org-tools.restore";
export const MAX_BACKUP_BYTES = 512 * 1024 * 1024;
export const MAX_RESTORE_METADATA = 4096;

export function restoreBody(file: Blob, currentPassword: string, passphrase: string) {
  if (!file.size || file.size > MAX_BACKUP_BYTES) throw new RangeError("invalid_backup");
  const bytes = new TextEncoder().encode(
    JSON.stringify({ currentPassword, passphrase, size: file.size }),
  );
  if (bytes.length > MAX_RESTORE_METADATA) throw new RangeError("invalid_metadata");
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, bytes.length);
  return new Blob([length, bytes, file], { type: RESTORE_MEDIA_TYPE });
}
