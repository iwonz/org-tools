import type { SignInMethod } from "@org-tools/types";
import type { PoolClient } from "pg";
import { hashPassword } from "@/server/auth-crypto";
import { type AuthenticatedSession, AuthenticationError, AuthService } from "@/server/auth-service";
import { assertActiveSession, getDatabasePool, withDatabaseTransaction } from "@/server/database";
import {
  type Application,
  enrollmentAudit,
  lockPolicy,
  rateLimitEnrollment,
} from "@/server/enrollment";
import type { Provider } from "@/server/provider-settings";

const denied = (): never => {
  throw new AuthenticationError("invalid_credentials");
};

export const readMethods = async (session: AuthenticatedSession) => {
  const { rows } = await getDatabasePool().query<SignInMethod>(
    `SELECT p.id,p.name,p.preset,p.enabled, i.account_id IS NOT NULL AS connected
     FROM accounts a CROSS JOIN oidc_providers p
     LEFT JOIN account_identities i ON i.account_id=a.id AND i.provider_id=p.id
     WHERE a.id=$1 AND (p.enabled OR i.account_id IS NOT NULL)
     ORDER BY connected DESC,p.name,p.id`,
    [session.account.id],
  );
  return rows;
};

export const confirmPassword = async (session: AuthenticatedSession, password: unknown) => {
  if (typeof password !== "string" || password.length > 256) throw new SyntaxError();
  await rateLimitEnrollment("methods", session.account.id);
  await new AuthService().verifyCurrentPassword(session, password);
};

const withOwner = async (
  session: AuthenticatedSession,
  change: (client: PoolClient, email: string) => Promise<void>,
) =>
  withDatabaseTransaction(async (client) => {
    await lockPolicy(client);
    const { rows } = await client.query<{ normalized_email: string }>(
      `SELECT normalized_email FROM accounts WHERE id=$1 AND status='active' AND NOT must_change_password FOR UPDATE`,
      [session.account.id],
    );
    const owner = rows[0];
    if (!owner) return denied();
    await assertActiveSession(client, session.account.id, session.sessionId);
    await change(client, owner.normalized_email);
    await client.query(
      "UPDATE sessions SET revoked_at=clock_timestamp() WHERE account_id=$1 AND id<>$2 AND revoked_at IS NULL",
      [session.account.id, session.sessionId],
    );
    await client.query("DELETE FROM oidc_flows WHERE link_session_id=$1", [session.sessionId]);
  });

export const setInitialPassword = async (session: AuthenticatedSession, password: unknown) => {
  if (session.accountSummary.hasPassword || typeof password !== "string" || password.length > 256)
    return denied();
  await rateLimitEnrollment("methods", session.account.id);
  const hash = await hashPassword(password);
  await withOwner(session, async (client) => {
    const result = await client.query(
      `UPDATE accounts SET password_hash=$1, sole_provider_id=NULL, updated_at=clock_timestamp()
       WHERE id=$2 AND password_hash IS NULL AND sole_provider_id IS NOT NULL
       AND EXISTS (SELECT 1 FROM sessions WHERE id=$3 AND account_id=$2 AND created_at>clock_timestamp()-interval '5 minutes')`,
      [hash, session.account.id, session.sessionId],
    );
    if (!result.rowCount) return denied();
    await enrollmentAudit(client, "auth.password.set", [session.account.id], session.account.id);
  });
};

export const connectIdentity = async (
  session: AuthenticatedSession,
  provider: Provider,
  identity: Application,
) =>
  withOwner(session, async (client, email) => {
    if (identity.email !== email || identity.provider_id !== provider.id || !identity.subject)
      return denied();
    const result = await client.query(
      `INSERT INTO account_identities(account_id,provider_id,subject)
       SELECT a.id,p.id,$3 FROM accounts a CROSS JOIN oidc_providers p
       WHERE a.id=$1 AND a.password_hash IS NOT NULL AND p.id=$2 AND p.enabled AND p.revision=$4
       AND NOT EXISTS (SELECT 1 FROM registrations WHERE provider_id=p.id AND subject=$3)
       ON CONFLICT DO NOTHING`,
      [session.account.id, provider.id, identity.subject, provider.revision],
    );
    if (!result.rowCount) return denied();
    await enrollmentAudit(client, "oidc.connect", [provider.id], session.account.id);
  });

export const disconnectIdentity = async (session: AuthenticatedSession, id: string) =>
  withOwner(session, async (client) => {
    const result = await client.query(
      `DELETE FROM account_identities i USING accounts a WHERE i.account_id=a.id AND a.id=$1
       AND i.provider_id=$2 AND a.password_hash IS NOT NULL`,
      [session.account.id, id],
    );
    if (!result.rowCount) return denied();
    await enrollmentAudit(client, "oidc.disconnect", [id], session.account.id);
  });
