import { sessionCookie } from "@/server/auth-service";
import { authenticateRequest, json, withApi } from "@/server/http-api";
import { completeOidc, flowCookie, oidcFailure } from "@/server/oidc";
import { readJson, validatePublicMutationRequest } from "@/server/request-security";

export const POST = (request: Request) =>
  withApi(async () => {
    validatePublicMutationRequest(request);
    const input = await readJson(request, 16384);
    const session = await completeOidc(request, input, () =>
      authenticateRequest(request, { mutation: true }),
    ).catch(oidcFailure);
    const response = json({ pending: !session, connected: session === "connected" });
    response.headers.append("Set-Cookie", flowCookie(""));
    if (session && session !== "connected")
      response.headers.append(
        "Set-Cookie",
        sessionCookie(session.sessionToken, session.factorPending ? 300 : undefined),
      );
    return response;
  }, request);
