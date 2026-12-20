import { MAX_BACKUP_BYTES, MAX_RESTORE_METADATA } from "@/lib/modules/backup";
import { exactRecord } from "@/server/request-security";

export { BackupService } from "./service";
export { backupStream } from "./stream";

// Consume the prefix separately so no second copy of the archive or Base64 string is needed.
export async function readRestoreBody(request: Request) {
  if (!request.body) throw new SyntaxError();
  const reader = request.body.getReader();
  let chunk: Uint8Array = new Uint8Array();
  const readExactly = async (size: number) => {
    const result = Buffer.allocUnsafe(size);
    let offset = 0;
    while (offset < size) {
      if (!chunk.length) {
        const next = await reader.read();
        if (next.done) throw new SyntaxError();
        chunk = next.value;
      }
      const count = Math.min(chunk.length, size - offset);
      result.set(chunk.subarray(0, count), offset);
      offset += count;
      chunk = chunk.subarray(count);
    }
    return result;
  };

  try {
    const length = (await readExactly(4)).readUInt32BE();
    if (!length || length > MAX_RESTORE_METADATA) throw new SyntaxError();
    const header = new TextDecoder("utf-8", { fatal: true }).decode(await readExactly(length));
    const { currentPassword, passphrase, size } = exactRecord(JSON.parse(header), [
      "currentPassword",
      "passphrase",
      "size",
    ]);
    const declared = request.headers.get("content-length");
    if (
      typeof currentPassword !== "string" ||
      typeof passphrase !== "string" ||
      typeof size !== "number" ||
      !Number.isSafeInteger(size) ||
      size < 1 ||
      size > MAX_BACKUP_BYTES ||
      (declared !== null && declared !== String(size + length + 4))
    )
      throw new SyntaxError();
    const file = await readExactly(size);
    if (chunk.length || !(await reader.read()).done) throw new SyntaxError();
    return { file, currentPassword, passphrase };
  } catch {
    await reader.cancel().catch(() => undefined);
    throw new SyntaxError();
  } finally {
    reader.releaseLock();
  }
}
