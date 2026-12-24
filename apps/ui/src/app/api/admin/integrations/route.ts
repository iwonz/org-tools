import { authenticateRequest, json, withApi } from "@/server/http-api";
import { sources } from "@/server/modules/integrations";
import { AuthorizationDeniedError } from "@/server/organization-authorization";
import { readJson } from "@/server/request-security";

export const dynamic = "force-dynamic";
export const GET = (request: Request) =>
  withApi(async () => json(await sources(await authenticateRequest(request))), request);
export const POST = (request: Request) =>
  withApi(async () => {
    const session = await authenticateRequest(request, { mutation: true });
    if (session.role.systemKey !== "superAdmin") throw new AuthorizationDeniedError();
    return json(await sources(session, await readJson(request, 65536)));
  }, request);
