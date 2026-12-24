import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import {
  factorPurpose,
  hrPurpose,
  rotateCredentials,
  seal,
  unseal,
} from "../../../../scripts/credential-seal.mjs";
import { parseFactorCommand } from "./index";
import { authenticatorKey, matchingCounter } from "./totp";

it("matches the six-digit suffix of RFC 6238 appendix B and rejects replay", () => {
  const bytes = Buffer.from("12345678901234567890");
  expect(authenticatorKey(bytes)).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  expect(matchingCounter(bytes, "287082", -1, 59000)).toBe(1);
  expect(matchingCounter(bytes, "287082", 1, 59000)).toBeNull();
  expect(matchingCounter(bytes, "287082", -1, 60000)).toBe(1);
  expect(matchingCounter(bytes, "287082", -1, 90000)).toBeNull();
  expect(matchingCounter(bytes, "005924", -1, 1234567890000)).toBe(41152263);
  expect(matchingCounter(bytes, "353130", -1, 20000000000000)).toBe(666666666);
  expect(matchingCounter(bytes, "123", -1, 59000)).toBeNull();
});

it("only accepts complete known factor commands", () => {
  const value = { action: "factor.verify", code: "123456", password: "" };
  expect(parseFactorCommand(value)).toEqual(value);
  expect(() => parseFactorCommand({ ...value, id: "other" })).toThrow();
  expect(() => parseFactorCommand({ ...value, action: "factor.unknown" })).toThrow();
  expect(() => parseFactorCommand({ ...value, password: null })).toThrow();
});

it("rotates existing provider and factor ciphertext once and binds it to its owner and purpose", async () => {
  const old = randomUUID(),
    current = randomUUID(),
    providerKey = randomUUID(),
    seed = randomUUID();
  const id = randomUUID(),
    issuer = "https://login.example.test",
    purpose = `org-tools:oidc:${issuer}`;
  const provider = { id, issuer, client_secret: seal(old, id, purpose, providerKey) };
  const factor = { account_id: id, sealed_key: seal(old, id, factorPurpose, seed) };
  const settings = { url: "https://hr.example.test/odata/standard.odata", user: "service" };
  const source = { id, settings, credential: seal(old, id, hrPurpose(settings), providerKey) };
  const query = vi.fn(async (sql: string, params?: string[]) => {
    if (sql.includes("hr_sources")) {
      if (params?.[0]) source.credential = params[0];
      return { rows: [source] };
    }
    if (sql.startsWith("SELECT"))
      return { rows: sql.includes("oidc_providers") ? [provider] : [factor] };
    if (!params?.[0]) throw new Error("Missing ciphertext");
    if (sql.includes("oidc_providers")) provider.client_secret = params[0];
    else factor.sealed_key = params[0];
    return { rows: [] };
  });
  await expect(rotateCredentials({ query }, current, randomUUID())).rejects.toThrow();
  await rotateCredentials({ query }, current, old);
  expect(unseal(current, id, hrPurpose(settings), source.credential)).toBe(providerKey);
  expect(unseal(current, id, purpose, provider.client_secret)).toBe(providerKey);
  expect(unseal(current, id, factorPurpose, factor.sealed_key)).toBe(seed);
  expect(() => unseal(old, id, factorPurpose, factor.sealed_key)).toThrow();
  expect(() => unseal(current, randomUUID(), factorPurpose, factor.sealed_key)).toThrow();
  expect(() => unseal(current, id, purpose, factor.sealed_key)).toThrow();
  query.mockClear();
  await rotateCredentials({ query }, current, old);
  expect(query).toHaveBeenCalledTimes(3);
});
