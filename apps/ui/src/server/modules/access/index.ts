import { randomUUID } from "node:crypto";
import type { AdminCommand, AdminCommandResult, AdminData } from "@org-tools/types";
import type { Pool, PoolClient } from "pg";
import { readAuditPage } from "@/server/audit-query";
import { type AuthenticatedSession, AuthService } from "@/server/auth-service";
import { assertActiveSession, getDatabasePool, withDatabaseTransaction } from "@/server/database";
import { manageEnrollment } from "@/server/enrollment-admin";
import { AuthorizationDeniedError } from "@/server/organization-authorization";
import { appendAuditEvent, OrganizationRepository } from "@/server/organization-repository";
import {
  changeEmail,
  createAccount,
  resetPassword,
  revokeSessions,
  updateAccess,
  updateStatus,
} from "./accounts";
import { updatePolicy } from "./policy";
import { readAdministration } from "./read";

export { parseAdminCommand } from "./decode";

const assertSuperAdmin = (session: AuthenticatedSession): void => {
  if (session.role.systemKey !== "superAdmin") throw new AuthorizationDeniedError();
};

export class AdminService {
  constructor(private readonly pool: Pool = getDatabasePool()) {}

  async audit(session: AuthenticatedSession, params: URLSearchParams) {
    assertSuperAdmin(session);
    return readAuditPage(this.pool, params);
  }

  async read(session: AuthenticatedSession): Promise<AdminData> {
    assertSuperAdmin(session);
    return readAdministration(this.pool);
  }

  async execute(session: AuthenticatedSession, command: AdminCommand): Promise<AdminCommandResult> {
    assertSuperAdmin(session);
    if (command.type === "user.email.update") {
      await new AuthService(this.pool).verifyCurrentPassword(session, command.currentPassword);
    }
    const correlationId = randomUUID();
    return withDatabaseTransaction(async (client) => {
      await assertActiveSession(client, session.account.id, session.sessionId);
      const { action, targetIds, result } = await dispatchAdministration(
        client,
        command,
        session.sessionId,
      );
      await appendAuditEvent(client, {
        action,
        actorAccountId: session.account.id,
        correlationId,
        result: "succeeded",
        targetIds,
      });
      await new OrganizationRepository(this.pool).incrementSecurityRevision(client, "security");
      return result;
    }, this.pool);
  }
}

type Outcome = { action: string; targetIds: string[]; result: AdminCommandResult };

async function dispatchAdministration(
  client: PoolClient,
  command: AdminCommand,
  sessionId: string,
): Promise<Outcome> {
  switch (command.type) {
    case "provider.delete":
    case "provider.save":
    case "registration.policy":
    case "registration.decide": {
      const targetIds = await manageEnrollment(client, command);
      const action =
        command.type === "registration.decide"
          ? command.approve
            ? "registration.approve"
            : "registration.reject"
          : command.type;
      return { action, targetIds, result: {} };
    }
    case "policy.update":
      await updatePolicy(client, command);
      return { action: command.type, targetIds: [command.resourceId], result: {} };
    case "user.create": {
      const { accountId, temporaryPassword } = await createAccount(client, command);
      return { action: command.type, targetIds: [accountId], result: { temporaryPassword } };
    }
    case "user.password.reset": {
      const temporaryPassword = await resetPassword(client, command);
      return {
        action: command.type,
        targetIds: [command.accountId],
        result: { temporaryPassword },
      };
    }
    case "user.active.update":
      await updateStatus(client, command);
      break;
    case "user.access.update":
      await updateAccess(client, command);
      break;
    case "user.sessions.revoke":
      await revokeSessions(client, command);
      break;
    case "user.email.update":
      await changeEmail(client, command, sessionId);
      break;
    default:
      command satisfies never;
      throw new SyntaxError();
  }
  return { action: command.type, targetIds: [command.accountId], result: {} };
}
