import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseAdminCommand } from "@/server/admin-service";
import { authorizationUrl, exchangeCode } from "@/server/oidc";
import { EMPLOYEE_ROLE_ID, MANAGER_ROLE_ID, SUPER_ADMIN_ROLE_ID } from "@/server/permissions";
import { mappedRole, parseProviderSettings, sealSecret } from "@/server/provider-settings";

const issuer = "https://login.example.test";
const settings = {
  issuer,
  name: "Example",
  client_id: "test-client",
  groups_claim: "groups",
  scopes: "groups",
  fallback: EMPLOYEE_ROLE_ID,
  rules: [
    { group: "Managers", roleId: MANAGER_ROLE_ID },
    { group: "Everyone", roleId: EMPLOYEE_ROLE_ID },
  ],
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

  it("uses ordered rules and accepts absent groups", () => {
    expect(mappedRole(settings, ["Everyone", "Managers"])).toBe(MANAGER_ROLE_ID);
    for (const groups of [undefined, [], ["managers"], ["Other"]])
      expect(mappedRole(settings, groups)).toBe(EMPLOYEE_ROLE_ID);
    expect(() => mappedRole(settings, "Managers")).toThrow();
  });

  it("rejects unsafe providers, ambiguous rules, elevated roles and extra privileges", () => {
    for (const change of [
      { issuer: "http://login.example.test" },
      { issuer: `${issuer}?q=1` },
      { issuer: "https://user@login.example.test" },
      { fallback: SUPER_ADMIN_ROLE_ID },
      { rules: [{ group: "one", roleId: SUPER_ADMIN_ROLE_ID }] },
      { rules: settings.rules.concat(settings.rules) },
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
      response_types_supported: ["code"],
      subject_types_supported: ["public"],
      id_token_signing_alg_values_supported: ["RS256"],
    };
    vi.stubGlobal("fetch", async (url: string, options: RequestInit) => {
      if (url === `${issuer}/.well-known/openid-configuration`) return Response.json(metadata);
      if (url === `${issuer}/keys`)
        return Response.json({
          keys: [{ ...publicKey.export({ format: "jwk" }), kid: "test", alg: "RS256" }],
        });
      expect(url).toBe(`${issuer}/token`);
      expect(String(options.body)).toContain(`code_verifier=${flow.verifier}`);
      const body = `${encode({ alg: "RS256", kid: "test" })}.${encode({ ...claims, ...changes })}`;
      const signature = sign("RSA-SHA256", Buffer.from(body), privateKey);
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
      role_id: MANAGER_ROLE_ID,
      subject: "user",
      password_hash: null,
    });
    await expect(exchange(randomUUID())).rejects.toThrow();
    for (changes of [
      { email_verified: false },
      { nonce: "wrong" },
      { aud: "other" },
      { iss: "https://other.example.test" },
      { exp: now - 600 },
    ])
      await expect(exchange()).rejects.toThrow();
    changes = {};
    corrupt = true;
    await expect(exchange()).rejects.toThrow();
    metadata.token_endpoint = "https://other.example.test/token";
    await expect(authorizationUrl(provider, flow)).rejects.toThrow();
  });
});
