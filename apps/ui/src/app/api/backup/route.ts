import { RESTORE_MEDIA_TYPE } from "@/lib/modules/backup";
import { BackupService } from "@/server/backup-service";
import { authenticateRequest, json, withApi } from "@/server/http-api";
import { backupStream, readRestoreBody } from "@/server/modules/backup";
import { AuthorizationDeniedError } from "@/server/organization-authorization";
import { exactRecord, readJson } from "@/server/request-security";

export const dynamic = "force-dynamic";

export const POST = (request: Request) =>
  withApi(async () => {
    const session = await authenticateRequest(request, { mutation: true });
    if (session.role.systemKey !== "superAdmin") throw new AuthorizationDeniedError();
    if (
      request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() ===
      RESTORE_MEDIA_TYPE
    ) {
      const input = await readRestoreBody(request);
      await new BackupService().restore(
        session,
        input.currentPassword,
        input.passphrase,
        input.file,
      );
      return json({ ok: true });
    }
    const value = await readJson(request, 4096);
    if (typeof value !== "object" || value === null || Array.isArray(value))
      throw new SyntaxError();
    const action = (value as { action?: unknown }).action;
    if (action === "create") {
      const input = exactRecord(value, ["action", "currentPassword", "passphrase"]);
      if (typeof input.currentPassword !== "string" || typeof input.passphrase !== "string") {
        throw new SyntaxError();
      }
      const file = await new BackupService().create(
        session,
        input.currentPassword,
        input.passphrase,
      );
      return new Response(backupStream(file), {
        headers: {
          "Cache-Control": "no-store",
          "Content-Disposition": `attachment; filename="org-tools-${new Date().toISOString().slice(0, 10)}.org-tools-backup"`,
          "Content-Type": "application/vnd.org-tools.backup",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    throw new SyntaxError();
  }, request);
