import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { loadRuntimeConfig } from "@/server/runtime-config";
import { factorPurpose, seal, unseal } from "../../../../scripts/credential-seal.mjs";

export function authenticatorKey(bytes: Buffer) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let value = 0;
  let bits = 0;
  let result = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      result += alphabet[(value >>> bits) & 31];
    }
  }
  return result;
}

export function createFactor(accountId: string) {
  const bytes = randomBytes(20);
  return {
    key: authenticatorKey(bytes),
    sealed: seal(
      loadRuntimeConfig().sealingKey,
      accountId,
      factorPurpose,
      bytes.toString("base64url"),
    ),
  };
}

export function matchingCounter(key: Buffer, code: string, last: number, now = Date.now()) {
  if (!/^\d{6}$/u.test(code)) return null;
  const step = Math.floor(now / 30000);
  for (const counter of [step, step - 1, step + 1]) {
    if (counter <= last || counter < 0) continue;
    const message = Buffer.alloc(8);
    message.writeBigUInt64BE(BigInt(counter));
    const mac = createHmac("sha1", key).update(message).digest();
    const offset = mac.readUInt8(mac.length - 1) & 15;
    const expected = String((mac.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, "0");
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(code))) return counter;
  }
  return null;
}

export function verifyFactor(accountId: string, sealed: string, code: string, last: number) {
  const secret = unseal(loadRuntimeConfig().sealingKey, accountId, factorPurpose, sealed);
  return matchingCounter(Buffer.from(secret, "base64url"), code, last);
}
