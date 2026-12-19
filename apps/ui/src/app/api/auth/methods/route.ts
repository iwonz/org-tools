import { AuthService, clearSessionCookie, sessionCookie } from "@/server/auth-service";
import { getDatabasePool } from "@/server/database";
import { authenticateRequest, json, withApi } from "@/server/http-api";
import { parseFactorCommand, readFactor } from "@/server/modules/identity";
import { flowCookie, startOidc } from "@/server/oidc";
import { identifier } from "@/server/provider-settings";
import { exactRecord, readJson } from "@/server/request-security";
import {
  confirmPassword,
  disconnectIdentity,
  readMethods,
  setInitialPassword,
} from "@/server/sign-in-methods";

export const GET = (request: Request) =>
  withApi(async () => {
    const session = await authenticateRequest(request, { allowPendingFactor: true });
    return json({
      methods: session.factorPending ? [] : await readMethods(session),
      factor:
        session.role.systemKey === "superAdmin"
          ? {
              ...(await readFactor(getDatabasePool(), session.account.id)),
              pending: !!session.factorPending,
            }
          : null,
      csrfToken: await new AuthService().rotateCsrf(session),
    });
  }, request);

export const POST = (request: Request) =>
  withApi(async () => {
    const session = await authenticateRequest(request, {
      mutation: true,
      allowPendingFactor: true,
    });
    const value = await readJson(request, 4096);
    if (
      session.factorPending ||
      (value &&
        typeof value === "object" &&
        "action" in value &&
        typeof value.action === "string" &&
        value.action.startsWith("factor."))
    ) {
      const result = await new AuthService().changeFactor(session, parseFactorCommand(value));
      if (result.issued)
        return json(
          { ok: true, recoveryCodes: result.value.recoveryCodes },
          { headers: { "Set-Cookie": sessionCookie(result.issued.sessionToken) } },
        );
      if (result.cancelled)
        return json({ ok: true }, { headers: { "Set-Cookie": clearSessionCookie() } });
      return json(result.value);
    }
    if (
      typeof value === "object" &&
      value !== null &&
      "action" in value &&
      value.action === "password"
    ) {
      const { password } = exactRecord(value, ["action", "password"]);
      await setInitialPassword(session, password);
      return json({ ok: true });
    }
    const input = exactRecord(value, ["action", "id", "password"]);
    const id = identifier(input.id);
    await confirmPassword(session, input.password);
    if (input.action === "disconnect") {
      await disconnectIdentity(session, id);
      return json({ ok: true });
    }
    if (input.action !== "connect") throw new SyntaxError();
    const { browser, url } = await startOidc({ id }, session);
    return json({ url }, { headers: { "Set-Cookie": flowCookie(browser) } });
  }, request);
