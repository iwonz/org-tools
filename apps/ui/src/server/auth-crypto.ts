import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { argon2id, hash, needsRehash, verify } from "argon2";
import { hasValidPasswordLength, PASSWORD_LENGTH_ERROR } from "@/lib/password-policy";

export const ARGON2_OPTIONS = {
  hashLength: 32,
  memoryCost: 65_536,
  parallelism: 1,
  timeCost: 3,
  type: argon2id,
} as const;

export class PasswordPolicyError extends Error {
  constructor() {
    super(PASSWORD_LENGTH_ERROR);
    this.name = "PasswordPolicyError";
  }
}

export const normalizeAccountEmail = (input: string): string =>
  input.trim().normalize("NFKC").toLocaleLowerCase("en-US");

export const isPlausibleAccountEmail = (input: string): boolean => {
  const value = normalizeAccountEmail(input);
  if (value.length < 3 || value.length > 320 || /\s/u.test(value)) return false;
  const separator = value.lastIndexOf("@");
  return separator > 0 && separator < value.length - 1;
};

const commonPasswords = new Set([
  "password",
  "password1",
  "password!",
  "password123",
  "password123!",
  "p@ssw0rd",
  "passw0rd",
  "12345678",
  "123456789",
  "1234567890",
  "87654321",
  "0987654321",
  "00000000",
  "11111111",
  "qwertyui",
  "qwertyuiop",
  "qwerty123",
  "qwerty12",
  "1q2w3e4r",
  "1qaz2wsx",
  "qazwsxedc",
  "iloveyou",
  "abc12345",
  "abcd1234",
  "abcdefgh",
  "football",
  "baseball",
  "letmein1",
  "changeme",
  "changeme123",
  "welcome1",
  "welcome123",
  "administrator",
  "admin123",
  "admin1234",
  "orgtools",
  "org tools",
  "org-tools",
  "orgtools123",
]);

export const assertPasswordPolicy = (password: string): void => {
  if (
    !hasValidPasswordLength(password) ||
    commonPasswords.has(password.normalize("NFKC").trim().toLowerCase())
  )
    throw new PasswordPolicyError();
};

export const hashPassword = async (password: string): Promise<string> => {
  assertPasswordPolicy(password);
  return hash(password, ARGON2_OPTIONS);
};

// A successful login may upgrade cost parameters on an existing credential.
export const rehashVerifiedPassword = (password: string) => hash(password, ARGON2_OPTIONS);

export const verifyPassword = async (
  encodedHash: string,
  password: string,
): Promise<{ needsRehash: boolean; valid: boolean }> => {
  const valid = await verify(encodedHash, password).catch(() => false);
  return { needsRehash: valid && needsRehash(encodedHash, ARGON2_OPTIONS), valid };
};

export const createOpaqueToken = (): string => randomBytes(32).toString("base64url");

export const createSessionCsrfToken = (sessionId: string, secret: string): string =>
  createHmac("sha256", secret).update(`org-tools-session-csrf\0${sessionId}`).digest("base64url");

export const digestToken = (token: string): Buffer => createHash("sha256").update(token).digest();

export const safeTokenEqual = (left: string, right: string): boolean => {
  const leftDigest = digestToken(left);
  const rightDigest = digestToken(right);
  return timingSafeEqual(leftDigest, rightDigest);
};

export const createTemporaryPassword = (): string => {
  const value = randomBytes(24).toString("base64url");
  assertPasswordPolicy(value);
  return value;
};
