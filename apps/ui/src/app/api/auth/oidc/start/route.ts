import { AuthenticationError } from "@/server/auth-service";
import { json, withApi } from "@/server/http-api";
import { flowCookie, oidcFailure, startOidc } from "@/server/oidc";
import { readJson, validatePublicMutationRequest } from "@/server/request-security";

export const POST = (request: Request) =>
  withApi(async () => {
    validatePublicMutationRequest(request);
    const input = await readJson(request, 1024);
    try {
      const { url, browser } = await startOidc(input);
      return json({ url }, { headers: { "Set-Cookie": flowCookie(browser) } });
    } catch (error) {
      if (error instanceof AuthenticationError && error.code === "rate_limited") throw error;
      return oidcFailure();
    }
  }, request);
