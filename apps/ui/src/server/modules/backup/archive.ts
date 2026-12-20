import { constants } from "node:buffer";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { createGzip, gunzip } from "node:zlib";
import { argon2id, hash } from "argon2";
import type { PoolClient } from "pg";
import { MAX_BACKUP_BYTES } from "@/lib/modules/backup";
import { serializeBackup } from "./stream";
import { type BackupPayload, validateBackupPayload, validatedHistory } from "./validation";

const gunzipAsync = promisify(gunzip);
const MAGIC = Buffer.from("ORGTOOLS-BACKUP-1\n", "ascii");
const BACKUP_VERSION = 1;
const backupLimits = {
  plain: Math.min(MAX_BACKUP_BYTES, constants.MAX_STRING_LENGTH),
  file: MAX_BACKUP_BYTES,
};
type BackupHeader = {
  algorithm: "aes-256-gcm";
  formatVersion: 1;
  kdf: { memoryCost: 65_536; parallelism: 1; timeCost: 3; type: "argon2id" };
  nonce: string;
  salt: string;
  schemaVersion: number;
  tag: string;
};

const deriveKey = async (passphrase: string, salt: Buffer): Promise<Buffer> => {
  if ([...passphrase].length < 15 || [...passphrase].length > 128)
    throw new Error("invalid_passphrase");
  return hash(passphrase, {
    hashLength: 32,
    memoryCost: 65_536,
    parallelism: 1,
    raw: true,
    salt,
    timeCost: 3,
    type: argon2id,
  });
};

export const encryptBackupSegments = async (
  payload: BackupPayload,
  passphrase: string,
  limits = backupLimits,
  client?: PoolClient,
): Promise<Buffer[]> => {
  await validateBackupPayload(payload, payload.schemaVersion);
  const salt = randomBytes(16);
  const nonce = randomBytes(12);
  const key = await deriveKey(passphrase, salt);

  const headerWithoutTag = {
    algorithm: "aes-256-gcm" as const,
    formatVersion: BACKUP_VERSION as 1,
    kdf: {
      memoryCost: 65_536 as const,
      parallelism: 1 as const,
      timeCost: 3 as const,
      type: "argon2id" as const,
    },
    nonce: nonce.toString("base64url"),
    salt: salt.toString("base64url"),
    schemaVersion: payload.schemaVersion,
  };
  const aad = Buffer.from(JSON.stringify(headerWithoutTag), "utf8");
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(aad);
  const ciphertext: Buffer[] = [];
  let total = MAGIC.length + 4;
  const history = client ? validatedHistory(client, payload) : undefined;
  await pipeline(
    serializeBackup(payload, limits.plain, history),
    createGzip(),
    cipher,
    async (source) => {
      for await (const chunk of source) {
        const bytes = chunk as Buffer;
        total += bytes.length;
        if (total > limits.file) throw new RangeError("backup_too_large");
        ciphertext.push(bytes);
      }
    },
  );
  const header: BackupHeader = {
    ...headerWithoutTag,
    tag: cipher.getAuthTag().toString("base64url"),
  };
  const headerBytes = Buffer.from(JSON.stringify(header), "utf8");
  const size = Buffer.allocUnsafe(4);
  size.writeUInt32BE(headerBytes.length);
  if (total + headerBytes.length > limits.file) throw new RangeError("backup_too_large");
  return [MAGIC, size, headerBytes, ...ciphertext];
};

export const decryptBackup = async (file: Buffer, passphrase: string): Promise<BackupPayload> => {
  if (
    file.length > MAX_BACKUP_BYTES ||
    file.length < MAGIC.length + 4 ||
    !file.subarray(0, MAGIC.length).equals(MAGIC)
  ) {
    throw new Error("invalid_backup");
  }
  const headerLength = file.readUInt32BE(MAGIC.length);
  if (headerLength < 2 || headerLength > 16_384) throw new Error("invalid_backup");
  const headerStart = MAGIC.length + 4;
  if (headerStart + headerLength >= file.length) throw new Error("invalid_backup");
  const header = JSON.parse(
    file.subarray(headerStart, headerStart + headerLength).toString("utf8"),
  ) as BackupHeader;
  if (
    typeof header !== "object" ||
    header === null ||
    Object.keys(header).sort().join("\0") !==
      ["algorithm", "formatVersion", "kdf", "nonce", "salt", "schemaVersion", "tag"]
        .sort()
        .join("\0") ||
    header.formatVersion !== 1 ||
    header.algorithm !== "aes-256-gcm" ||
    header.kdf?.type !== "argon2id" ||
    Object.keys(header.kdf).sort().join("\0") !==
      ["memoryCost", "parallelism", "timeCost", "type"].sort().join("\0") ||
    header.kdf.memoryCost !== 65_536 ||
    header.kdf.timeCost !== 3 ||
    header.kdf.parallelism !== 1 ||
    !Number.isSafeInteger(header.schemaVersion) ||
    header.schemaVersion < 1
  ) {
    throw new Error("invalid_backup");
  }
  const { tag, ...headerWithoutTag } = header;
  const salt = Buffer.from(header.salt, "base64url");
  const nonce = Buffer.from(header.nonce, "base64url");
  const authenticationTag = Buffer.from(tag, "base64url");
  if (salt.length !== 16 || nonce.length !== 12 || authenticationTag.length !== 16) {
    throw new Error("invalid_backup");
  }
  const key = await deriveKey(passphrase, salt);
  const decipher = createDecipheriv("aes-256-gcm", key, nonce);
  decipher.setAAD(Buffer.from(JSON.stringify(headerWithoutTag), "utf8"));
  decipher.setAuthTag(authenticationTag);
  const compressed = Buffer.concat([
    decipher.update(file.subarray(headerStart + headerLength)),
    decipher.final(),
  ]);
  const decompressed = await gunzipAsync(compressed, {
    maxOutputLength: backupLimits.plain,
  });
  const value = JSON.parse(decompressed.toString("utf8")) as BackupPayload;
  if (value.schemaVersion !== header.schemaVersion) throw new Error("invalid_backup");
  return value;
};
