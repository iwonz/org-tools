import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import type { ProviderSettings } from "@org-tools/types";
import { SUPER_ADMIN_ROLE_ID } from "@/server/permissions";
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

const role = (value: unknown) => {
  const id = identifier(value);
  if (id === SUPER_ADMIN_ROLE_ID) throw new SyntaxError();
  return id;
};

export const parseProviderSettings = (value: unknown): ProviderSettings => {
  const data = exactRecord(value, [
    "name",
    "issuer",
    "client_id",
    "groups_claim",
    "scopes",
    "fallback",
    "rules",
  ]);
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
  if (!Array.isArray(data.rules) || data.rules.length > 64) throw new SyntaxError();
  const rules = data.rules.map((raw) => {
    const rule = exactRecord(raw, ["group", "roleId"]);
    return { group: boundedText(rule.group, 256).trim(), roleId: role(rule.roleId) };
  });
  if (new Set(rules.map((rule) => rule.group)).size !== rules.length) throw new SyntaxError();
  return {
    issuer,
    name: boundedText(data.name, 80).trim(),
    client_id: boundedText(data.client_id, 256).trim(),
    groups_claim: boundedText(data.groups_claim, 256).trim(),
    scopes,
    fallback: role(data.fallback),
    rules,
  };
};

export const providerRoles = (provider: ProviderSettings) => [
  ...new Set([provider.fallback, ...provider.rules.map((rule) => rule.roleId)]),
];

export const mappedRole = (provider: ProviderSettings, groups: unknown) => {
  if (groups === undefined || groups === null) return provider.fallback;
  if (
    !Array.isArray(groups) ||
    groups.length > 2048 ||
    groups.some((group) => typeof group !== "string" || group.length > 1024)
  )
    throw new SyntaxError();
  const memberships = new Set(groups);
  return provider.rules.find((rule) => memberships.has(rule.group))?.roleId ?? provider.fallback;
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
