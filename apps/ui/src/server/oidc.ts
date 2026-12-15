import * as oidc from "openid-client";
import { createOpaqueToken, digestToken } from "@/server/auth-crypto";
import { AuthenticationError, sessionCookieName } from "@/server/auth-service";
import { getDatabasePool, withDatabaseTransaction } from "@/server/database";
import {
  type Application,
  enrollmentAudit,
  rateLimitEnrollment,
  registrationEmail,
  signInFederated,
} from "@/server/enrollment";
import {
  boundedText,
  identifier,
  mappedRole,
  openSecret,
  type Provider,
  providerRedirect,
} from "@/server/provider-settings";
import { exactRecord, parseCookie } from "@/server/request-security";
import { loadRuntimeConfig } from "@/server/runtime-config";

const reject = (): never => {
  throw new AuthenticationError("invalid_credentials");
};
const checkEndpoint = (url: URL, origin: string) => {
  if (
    url.protocol !== "https:" ||
    url.origin !== origin ||
    url.username ||
    url.password ||
    url.hash
  )
    reject();
};

// Next.js must never cache a provider response. Bound decoded bytes as well as request time.
const providerFetch =
  (origin: string): oidc.CustomFetch =>
  async (url, options) => {
    checkEndpoint(new URL(url), origin);
    const response = await fetch(url, {
      ...options,
      body:
        options.body instanceof Uint8Array ? new Uint8Array(options.body) : (options.body ?? null),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok || !response.body) return reject();
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 512 * 1024) {
        await reader.cancel();
        return reject();
      }
      chunks.push(value);
    }
    return new Response(Buffer.concat(chunks), {
      headers: response.headers,
      status: response.status,
    });
  };

const configuration = async (provider: Provider) => {
  const issuer = new URL(provider.issuer);
  const secret = openSecret(provider);
  const config = await oidc.discovery(
    issuer,
    provider.client_id,
    secret,
    oidc.ClientSecretBasic(secret),
    {
      [oidc.customFetch]: providerFetch(issuer.origin),
      timeout: 8,
      execute: [oidc.enableNonRepudiationChecks],
    },
  );
  const metadata = config.serverMetadata();
  if (metadata.issuer !== provider.issuer) reject();
  for (const endpoint of [
    metadata.authorization_endpoint,
    metadata.token_endpoint,
    metadata.jwks_uri,
  ]) {
    if (!endpoint) return reject();
    checkEndpoint(new URL(endpoint), issuer.origin);
  }
  return config;
};

type Flow = { nonce: string; verifier: string; state: string };

export const authorizationUrl = async (provider: Provider, { nonce, verifier, state }: Flow) => {
  const config = await configuration(provider);
  const scope = [
    ...new Set(["openid", "email", "profile", ...provider.scopes.split(" ").filter(Boolean)]),
  ].join(" ");
  return oidc.buildAuthorizationUrl(config, {
    scope,
    redirect_uri: providerRedirect(provider.id),
    response_type: "code",
    response_mode: "fragment",
    state,
    nonce,
    code_challenge_method: "S256",
    code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
  }).href;
};

export const exchangeCode = async (
  provider: Provider,
  params: URLSearchParams,
  flow: Flow,
): Promise<Application> => {
  const url = new URL(providerRedirect(provider.id));
  url.search = params.toString();
  const config = await configuration(provider);
  const response = await oidc.authorizationCodeGrant(config, url, {
    expectedState: flow.state,
    expectedNonce: flow.nonce,
    pkceCodeVerifier: flow.verifier,
    idTokenExpected: true,
  });
  const claims = response.claims();
  if (
    claims?.email_verified !== true ||
    (claims.azp !== undefined && claims.azp !== provider.client_id)
  )
    return reject();
  return {
    email: registrationEmail(claims.email),
    first_name: boundedText(claims.given_name ?? "", 120, true).trim(),
    last_name: boundedText(claims.family_name ?? "", 120, true).trim(),
    provider_id: provider.id,
    subject: boundedText(claims.sub, 255),
    role_id: mappedRole(
      provider,
      Object.hasOwn(claims, provider.groups_claim) ? claims[provider.groups_claim] : undefined,
    ),
    password_hash: null,
  };
};

const cookieName = () => `${sessionCookieName()}-oidc`;
export const flowCookie = (browser: string) =>
  `${cookieName()}=${browser}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${browser ? 300 : 0}${loadRuntimeConfig().publicOrigin.startsWith("https:") ? "; Secure" : ""}`;

const findProvider = async (id: string) => {
  const { rows } = await getDatabasePool().query<Provider>(
    "SELECT * FROM oidc_providers WHERE id=$1 AND enabled",
    [id],
  );
  return rows[0] ?? reject();
};

export const startOidc = async (value: unknown) => {
  const provider = await findProvider(identifier(exactRecord(value, ["id"]).id));
  await rateLimitEnrollment("oidc");
  const browser = createOpaqueToken();
  const flow = {
    nonce: oidc.randomNonce(),
    state: oidc.randomState(),
    verifier: oidc.randomPKCECodeVerifier(),
  };
  const url = await authorizationUrl(provider, flow);
  await withDatabaseTransaction(async (client) => {
    await client.query("DELETE FROM oidc_flows WHERE expires_at<=clock_timestamp()");
    await client.query(
      `INSERT INTO oidc_flows(state_hash,browser_hash,provider_id,revision,nonce,verifier)
 VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        digestToken(flow.state),
        digestToken(browser),
        provider.id,
        provider.revision,
        flow.nonce,
        flow.verifier,
      ],
    );
  });
  return { browser, url };
};

export const completeOidc = async (request: Request, value: unknown) => {
  const input = exactRecord(value, ["id", "response"]);
  const id = identifier(input.id);
  const params = new URLSearchParams(boundedText(input.response, 12288));
  const state = boundedText(params.get("state"), 256);
  const browser = parseCookie(request, cookieName());
  if (browser?.length !== 43 || params.getAll("state").length !== 1) return reject();
  const { rows } = await withDatabaseTransaction((client) =>
    client.query<{ revision: string; nonce: string; verifier: string }>(
      `DELETE FROM oidc_flows WHERE state_hash=$1 AND browser_hash=$2 AND provider_id=$3 AND expires_at>clock_timestamp()
 RETURNING revision,nonce,verifier`,
      [digestToken(state), digestToken(browser), id],
    ),
  );
  const flow = rows[0];
  if (!flow || params.has("error") || params.getAll("code").length !== 1) return reject();
  const provider = await findProvider(id);
  if (provider.revision !== flow.revision) return reject();
  const account = await exchangeCode(provider, params, { ...flow, state });
  return signInFederated(provider, account);
};

export const oidcFailure = async () => {
  await withDatabaseTransaction((client) =>
    enrollmentAudit(client, "oidc.login", [], null, "denied"),
  );
  return reject();
};
