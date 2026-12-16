import { AuthService } from "@/server/auth-service";
import { authenticateRequest, json, withApi } from "@/server/http-api";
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
    const session = await authenticateRequest(request);
    return json({
      methods: await readMethods(session),
      csrfToken: await new AuthService().rotateCsrf(session),
    });
  }, request);

export const POST = (request: Request) =>
  withApi(async () => {
    const session = await authenticateRequest(request, { mutation: true });
    const value = await readJson(request, 4096);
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
