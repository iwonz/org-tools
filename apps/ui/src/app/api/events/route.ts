import { getDatabasePool } from "@/server/database";
import { authenticateRequest, withApi } from "@/server/http-api";

import { stateEvents } from "@/server/modules/state";

export const dynamic = "force-dynamic";

export const GET = (request: Request) =>
  withApi(async () => {
    const session = await authenticateRequest(request);
    const stream = await stateEvents(
      getDatabasePool(),
      session.sessionId,
      request.headers.get("last-event-id"),
    );
    return new Response(stream, {
      headers: {
        "Cache-Control": "no-cache, no-store",
        Connection: "keep-alive",
        "Content-Type": "text/event-stream; charset=utf-8",
        "X-Accel-Buffering": "no",
      },
    });
  }, request);
