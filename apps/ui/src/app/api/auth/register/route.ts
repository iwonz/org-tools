import { registerPassword } from "@/server/enrollment";
import { json, withApi } from "@/server/http-api";
import { readJson, validatePublicMutationRequest } from "@/server/request-security";

export const POST = (request: Request) =>
  withApi(async () => {
    validatePublicMutationRequest(request);
    await registerPassword(await readJson(request, 8192));
    return json({ accepted: true }, { status: 202 });
  }, request);
