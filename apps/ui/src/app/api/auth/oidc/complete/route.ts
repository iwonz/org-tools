import { sessionCookie } from "@/server/auth-service";
import { json, withApi } from "@/server/http-api";
import { completeOidc, flowCookie, oidcFailure } from "@/server/oidc";
import { readJson, validatePublicMutationRequest } from "@/server/request-security";

export const POST = (request: Request) =>
  withApi(async () => {
    validatePublicMutationRequest(request);
    const input = await readJson(request, 16384);
    const session = await completeOidc(request, input).catch(oidcFailure);
    const response = json({ pending: !session });
    response.headers.append("Set-Cookie", flowCookie(""));
    if (session) response.headers.append("Set-Cookie", sessionCookie(session.sessionToken));
    return response;
  }, request);
