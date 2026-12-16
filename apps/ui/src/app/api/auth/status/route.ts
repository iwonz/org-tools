import { AuthService } from "@/server/auth-service";
import { signInOptions } from "@/server/enrollment";
import { json, withApi } from "@/server/http-api";

export const dynamic = "force-dynamic";

export const GET = (request: Request) =>
  withApi(
    async () =>
      json(
        (await new AuthService().needsSetup())
          ? { kind: "setup" }
          : { kind: "login", ...(await signInOptions()) },
      ),
    request,
  );
