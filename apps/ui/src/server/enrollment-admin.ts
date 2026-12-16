import type { EnrollmentSettings, ProviderSettings } from "@org-tools/types";
import type { Pool, PoolClient } from "pg";
import { decideRegistration, lockPolicy } from "@/server/enrollment";
import {
  boundedText,
  identifier,
  parseProviderSettings,
  providerRedirect,
  sealSecret,
} from "@/server/provider-settings";
import { exactRecord } from "@/server/request-security";

export type EnrollmentCommand =
  | { type: "registration.policy"; manual: boolean; approval: boolean }
  | { type: "registration.decide"; id: string; approve: boolean }
  | {
      type: "provider.save";
      id: string;
      create: boolean;
      enabled: boolean;
      settings: ProviderSettings;
      secret: string;
    }
  | { type: "provider.delete"; id: string };

export const parseEnrollmentCommand = (input: Record<string, unknown>): EnrollmentCommand => {
  const type = input.type;
  switch (type) {
    case "registration.policy":
      exactRecord(input, ["type", "manual", "approval"]);
      if (typeof input.manual !== "boolean" || typeof input.approval !== "boolean")
        throw new SyntaxError();
      return { type, manual: input.manual, approval: input.approval };
    case "registration.decide":
      exactRecord(input, ["type", "id", "approve"]);
      if (typeof input.approve !== "boolean") throw new SyntaxError();
      return { type, id: identifier(input.id), approve: input.approve };
    case "provider.save":
      exactRecord(input, ["type", "id", "settings", "enabled", "secret", "create"]);
      if (typeof input.enabled !== "boolean" || typeof input.create !== "boolean")
        throw new SyntaxError();
      return {
        type,
        id: identifier(input.id),
        create: input.create,
        enabled: input.enabled,
        secret: boundedText(input.secret, 2048, true),
        settings: parseProviderSettings(input.settings),
      };
    case "provider.delete":
      exactRecord(input, ["type", "id"]);
      return { type, id: identifier(input.id) };
    default:
      throw new SyntaxError();
  }
};

export const readEnrollment = async (pool: Pool): Promise<EnrollmentSettings> => {
  const [policy, providers, requests] = await Promise.all([
    pool.query("SELECT manual,approval FROM registration_policy"),
    pool.query(`SELECT id,name,preset,issuer,client_id,scopes,enabled,client_secret IS NOT NULL AS "hasSecret"
 FROM oidc_providers ORDER BY name,id`),
    pool.query(
      "SELECT id,email,first_name,last_name,provider_id,created_at FROM registrations ORDER BY created_at,id LIMIT 200",
    ),
  ]);
  return {
    manual: policy.rows[0].manual,
    approval: policy.rows[0].approval,
    providers: providers.rows.map((row) => ({ ...row, redirect: providerRedirect(row.id) })),
    requests: requests.rows,
  };
};

export const manageEnrollment = async (client: PoolClient, command: EnrollmentCommand) => {
  await lockPolicy(client);
  if (command.type === "registration.policy") {
    await client.query("UPDATE registration_policy SET manual=$1, approval=$2", [
      command.manual,
      command.approval,
    ]);
    return [];
  }
  if (command.type === "registration.decide") {
    await decideRegistration(client, command.id, command.approve);
    return [command.id];
  }
  if (command.type === "provider.delete") {
    const deleted = await client.query(
      `DELETE FROM oidc_providers WHERE id=$1 AND NOT EXISTS(SELECT 1 FROM account_identities WHERE provider_id=$1)
 AND NOT EXISTS(SELECT 1 FROM registrations WHERE provider_id=$1)`,
      [command.id],
    );
    if (!deleted.rowCount) throw new SyntaxError();
    return [command.id];
  }
  const { issuer, name, client_id, scopes, preset } = command.settings;
  const id = command.id;
  const secret = command.secret ? sealSecret(id, issuer, command.secret) : null;
  const args = [id, issuer, name, client_id, secret, scopes, command.enabled, preset];
  if (command.create) {
    if (!secret && command.enabled) throw new SyntaxError();
    const created = await client.query(
      `INSERT INTO oidc_providers(id,issuer,name,client_id,client_secret,scopes,enabled,preset)
 VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING`,
      args,
    );
    if (!created.rowCount) throw new SyntaxError();
  } else {
    const updated = await client.query(
      `UPDATE oidc_providers SET preset=$8,name=$3,client_id=$4,client_secret=COALESCE($5::text,client_secret),
 scopes=$6,enabled=$7,revision=gen_random_uuid()
 WHERE id=$1 AND issuer=$2 AND ($4=client_id OR $5::text IS NOT NULL) AND (NOT $7::boolean OR COALESCE($5::text,client_secret) IS NOT NULL)`,
      args,
    );
    if (!updated.rowCount) throw new SyntaxError();
    await client.query("DELETE FROM oidc_flows WHERE provider_id=$1", [id]);
    await client.query(
      "UPDATE sessions SET revoked_at=clock_timestamp() WHERE revoked_at IS NULL AND account_id IN (SELECT account_id FROM account_identities WHERE provider_id=$1)",
      [id],
    );
  }
  return [id];
};
