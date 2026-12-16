import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import type { ProviderPreset, ProviderSettings } from "@org-tools/types";
import { PROVIDER_PRESETS } from "@org-tools/types/security";
import { exactRecord } from "@/server/request-security";
import { loadRuntimeConfig } from "@/server/runtime-config";

export type Provider = ProviderSettings & {
  id: string;
  enabled: boolean;
  revision: string;
  client_secret: string | null;
};

export const providerRedirect = (id: string) =>
  `${loadRuntimeConfig().publicOrigin}/oidc/callback/${id}`;

export const boundedText = (value: unknown, max: number, optional = false): string => {
  if (
    typeof value !== "string" ||
    value.length > max ||
    /\p{Cc}/u.test(value) ||
    (!optional && !value.trim())
  )
    throw new SyntaxError();
  return value;
};

export const identifier = (value: unknown) => {
  const id = boundedText(value, 36);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(id))
    throw new SyntaxError();
  return id;
};

export const parseProviderSettings = (value: unknown): ProviderSettings => {
  const data = exactRecord(value, ["preset", "name", "issuer", "client_id", "scopes"]);
  const preset = data.preset as ProviderPreset;
  if (!PROVIDER_PRESETS.includes(preset)) throw new SyntaxError();
  const issuer = boundedText(data.issuer, 512);
  if (!URL.canParse(issuer)) throw new SyntaxError();
  const url = new URL(issuer);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (issuer !== url.href && issuer !== url.origin) ||
    issuer.includes("?") ||
    issuer.includes("#") ||
    url.pathname.includes("/.well-known/")
  )
    throw new SyntaxError();
  const scopes = boundedText(data.scopes, 256, true).trim();
  if (scopes && !/^[\w.:/-]+(?: [\w.:/-]+)*$/u.test(scopes)) throw new SyntaxError();
  return {
    preset,
    issuer,
    name: boundedText(data.name, 80).trim(),
    client_id: boundedText(data.client_id, 256).trim(),
    scopes,
  };
};

// The immutable issuer and provider ID bind an encrypted credential to one configuration.
const secretKey = (id: string, issuer: string) =>
  Buffer.from(
    hkdfSync("sha256", loadRuntimeConfig().database.password, id, `org-tools:oidc:${issuer}`, 32),
  );
export const sealSecret = (id: string, issuer: string, secret: string) => {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey(id, issuer), nonce);
  const body = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), body]).toString("base64url");
};
export const openSecret = (provider: Provider) => {
  if (!provider.client_secret) throw new SyntaxError();
  const data = Buffer.from(provider.client_secret, "base64url");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    secretKey(provider.id, provider.issuer),
    data.subarray(0, 12),
  );
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8");
};
