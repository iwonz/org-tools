import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseAdminCommand } from "@/server/modules/access";
import { authorizationUrl, exchangeCode } from "@/server/oidc";
import { SUPER_ADMIN_ROLE_ID } from "@/server/permissions";
import { parseProviderSettings, sealSecret } from "@/server/provider-settings";

const issuer = "https://login.example.test";
const settings = {
  preset: "custom" as const,
  issuer,
  name: "Example",
  client_id: "test-client",
  scopes: "",
};
const flow = { nonce: randomUUID(), state: randomUUID(), verifier: randomUUID() + randomUUID() };
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

describe("OIDC enrollment", () => {
  beforeEach(() => {
    for (const [name, value] of Object.entries({
      ORG_TOOLS_BACKUP_PATH: "/srv/test/backups",
      ORG_TOOLS_DB_HOST: "db",
      ORG_TOOLS_DB_PASSWORD: randomUUID(),
      ORG_TOOLS_DB_USER: "app",
      ORG_TOOLS_DB_PORT: "5432",
      ORG_TOOLS_DB_SSLMODE: "disable",
      ORG_TOOLS_PORT: "3000",
      ORG_TOOLS_PUBLIC_ORIGIN: "https://org.example.test",
      ORG_TOOLS_SETUP_TOKEN: randomUUID(),
      POSTGRES_DB: "test",
    }))
      vi.stubEnv(name, value);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("accepts a provider without role settings", () => {
    expect(parseProviderSettings(settings)).toEqual(settings);
  });

  it("rejects unsafe providers, obsolete group rules, elevated roles and extra privileges", () => {
    for (const change of [
      { preset: "unknown" },
      { issuer: "http://login.example.test" },
      { issuer: `${issuer}?q=1` },
      { issuer: "https://user@login.example.test" },
      { fallback: SUPER_ADMIN_ROLE_ID },
      { rules: [{ group: "one", roleId: SUPER_ADMIN_ROLE_ID }] },
      { groups_claim: "groups" },
    ])
      expect(() => parseProviderSettings({ ...settings, ...change })).toThrow();
    expect(() =>
      parseAdminCommand({
        type: "registration.decide",
        id: randomUUID(),
        approve: true,
        roleId: SUPER_ADMIN_ROLE_ID,
      }),
    ).toThrow();
  });

  it("checks signature, state, identity, nonce, audience and verified email using a local issuer double", async () => {
    const id = randomUUID();
    const provider = {
      ...settings,
      id,
      revision: randomUUID(),
      enabled: true,
      client_secret: sealSecret(id, issuer, randomUUID()),
    };
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: issuer,
      sub: "user",
      aud: settings.client_id,
      iat: now,
      exp: now + 600,
      nonce: flow.nonce,
      email: "Taylor@example.test",
      email_verified: true,
      groups: ["Managers"],
    };
    let changes: Record<string, unknown> = {};
    let corrupt = false;
    const metadata = {
      issuer,
      authorization_endpoint: `${issuer}/authorize`,
      token_endpoint: `${issuer}/token`,
      jwks_uri: `${issuer}/keys`,
      userinfo_endpoint: `${issuer}/userinfo`,
      response_types_supported: ["code"],
      subject_types_supported: ["public"],
      id_token_signing_alg_values_supported: ["RS256"],
    };
    const elliptic = generateKeyPairSync("ec", { namedCurve: "secp384r1" });
    let logto = false;
    let infoSubject = claims.sub;
    vi.stubGlobal("fetch", async (url: string, options: RequestInit) => {
      if (url === `${issuer}/userinfo`)
        return Response.json({
          sub: infoSubject,
          email: claims.email,
          email_verified: true,
          groups: claims.groups,
        });
      if (url === `${issuer}/.well-known/openid-configuration`) return Response.json(metadata);
      const alg = logto ? "ES384" : "RS256";
      if (url === `${issuer}/keys`)
        return Response.json({
          keys: [
            {
              ...(logto ? elliptic.publicKey : publicKey).export({ format: "jwk" }),
              kid: "test",
              alg,
            },
          ],
        });
      expect(url).toBe(`${issuer}/token`);
      expect(String(options.body)).toContain(`code_verifier=${flow.verifier}`);
      const body = `${encode({ alg, kid: "test" })}.${encode({ ...claims, ...changes })}`;
      const signature = logto
        ? sign("sha384", Buffer.from(body), { key: elliptic.privateKey, dsaEncoding: "ieee-p1363" })
        : sign("RSA-SHA256", Buffer.from(body), privateKey);
      if (corrupt) signature[0] = 1 ^ (signature[0] ?? 0);
      return Response.json({
        access_token: randomUUID(),
        token_type: "Bearer",
        id_token: `${body}.${signature.toString("base64url")}`,
      });
    });
    const url = new URL(await authorizationUrl(provider, flow));
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("redirect_uri")).toBe(
      `https://org.example.test/oidc/callback/${id}`,
    );
    expect(url.searchParams.has("client_secret")).toBe(false);
    const exchange = (state: string = flow.state) =>
      exchangeCode(provider, new URLSearchParams({ state, code: "sample" }), flow);
    await expect(exchange()).resolves.toMatchObject({
      email: "taylor@example.test",
      subject: "user",
      password_hash: null,
    });
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    changes = { groups: "untrusted", role_id: SUPER_ADMIN_ROLE_ID };
    expect(await exchange()).not.toHaveProperty("role_id");
    await expect(exchange(randomUUID())).rejects.toThrow();
    for (changes of [
      { email_verified: false },
      { nonce: "wrong" },
      { aud: "other" },
      { iss: "https://other.example.test" },
      { exp: now - 600 },
    ])
      await expect(exchange()).rejects.toThrow();
    changes = { email: undefined, email_verified: undefined, groups: undefined };
    const authelia = () =>
      exchangeCode(
        { ...provider, preset: "authelia" },
        new URLSearchParams({ state: flow.state, code: "sample" }),
        flow,
      );
    await expect(authelia()).resolves.toMatchObject({
      email: "taylor@example.test",
      subject: "user",
    });
    infoSubject = "another";
    await expect(authelia()).rejects.toThrow();
    logto = true;
    metadata.id_token_signing_alg_values_supported = ["ES384"];
    changes = { groups: undefined, roles: ["Managers"] };
    await expect(
      exchangeCode(
        { ...provider, preset: "logto" },
        new URLSearchParams({ state: flow.state, code: "sample" }),
        flow,
      ),
    ).resolves.toMatchObject({ email: "taylor@example.test", subject: "user" });
    await expect(exchange()).rejects.toThrow();
    logto = false;
    metadata.id_token_signing_alg_values_supported = ["RS256"];
    changes = {};
    corrupt = true;
    await expect(exchange()).rejects.toThrow();
    metadata.token_endpoint = "https://other.example.test/token";
    await expect(authorizationUrl(provider, flow)).rejects.toThrow();
  });
});
