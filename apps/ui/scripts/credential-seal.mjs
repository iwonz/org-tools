import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/** @param {string} root @param {string} owner @param {string} purpose */
function key(root, owner, purpose) {
  return Buffer.from(hkdfSync("sha256", root, owner, purpose, 32));
}

/** @param {string} root @param {string} owner @param {string} purpose @param {string} value */
export function seal(root, owner, purpose, value) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(root, owner, purpose), nonce);
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), body]).toString("base64url");
}

/** @param {string} root @param {string} owner @param {string} purpose @param {string} sealed */
export function unseal(root, owner, purpose, sealed) {
  const data = Buffer.from(sealed, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key(root, owner, purpose), data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8");
}

/** @param {{url:string, user:string}} settings */
export const hrPurpose = ({ url, user }) => `org-tools:hr:${JSON.stringify([url, user])}`;

export const factorPurpose = "org-tools:administrator-totp";

export async function rotateCredentials(client, current, previous) {
  if (!current || current.length < 32 || (previous && previous.length < 32))
    throw new Error("Invalid sealing key");
  const rotate = (id, purpose, data) => {
    try {
      unseal(current, id, purpose, data);
      return null;
    } catch {
      if (!previous) throw new Error("Previous sealing key required");
      return seal(current, id, purpose, unseal(previous, id, purpose, data));
    }
  };
  const providers = await client.query(
    "SELECT id,issuer,client_secret FROM oidc_providers WHERE client_secret IS NOT NULL FOR UPDATE",
  );
  for (const row of providers.rows) {
    const next = rotate(row.id, `org-tools:oidc:${row.issuer}`, row.client_secret);
    if (next)
      await client.query("UPDATE oidc_providers SET client_secret=$1 WHERE id=$2", [next, row.id]);
  }
  const sources = await client.query(
    "SELECT id, settings, credential FROM hr_sources WHERE credential IS NOT NULL FOR UPDATE",
  );
  for (const row of sources.rows) {
    const next = rotate(row.id, hrPurpose(row.settings), row.credential);
    if (next) await client.query("UPDATE hr_sources SET credential=$1 WHERE id=$2", [next, row.id]);
  }
  const factors = await client.query(
    "SELECT account_id,sealed_key FROM administrator_factors FOR UPDATE",
  );
  for (const row of factors.rows) {
    const next = rotate(row.account_id, factorPurpose, row.sealed_key);
    if (next)
      await client.query("UPDATE administrator_factors SET sealed_key=$1 WHERE account_id=$2", [
        next,
        row.account_id,
      ]);
  }
}
