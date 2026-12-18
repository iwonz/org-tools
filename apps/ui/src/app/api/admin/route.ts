import { authenticateRequest, json, withApi } from "@/server/http-api";
import { AdminService, parseAdminCommand } from "@/server/modules/access";
import { AuthorizationDeniedError } from "@/server/organization-authorization";
import { readJson } from "@/server/request-security";

export const dynamic = "force-dynamic";

export const GET = (request: Request) =>
  withApi(async () => {
    const session = await authenticateRequest(request);
    const params = new URL(request.url).searchParams;
    const admin = new AdminService();
    if (!params.size) return json(await admin.read(session));
    if (params.get("section") !== "audit" || params.getAll("section").length !== 1)
      throw new SyntaxError();
    params.delete("section");
    return json(await admin.audit(session, params));
  }, request);

export const POST = (request: Request) =>
  withApi(async () => {
    const session = await authenticateRequest(request, { mutation: true });
    if (session.role.systemKey !== "superAdmin") throw new AuthorizationDeniedError();
    const value = await readJson(request, 1024 * 1024);
    return json(await new AdminService().execute(session, parseAdminCommand(value)));
  }, request);
