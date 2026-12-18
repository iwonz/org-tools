import { authenticateRequest, json, withApi } from "@/server/http-api";
import { AdminService } from "@/server/modules/access";

export const dynamic = "force-dynamic";

export const GET = (request: Request) =>
  withApi(async () => {
    const session = await authenticateRequest(request);
    return json(await new AdminService().audit(session, new URL(request.url).searchParams));
  }, request);
