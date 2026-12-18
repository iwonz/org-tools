import type { CommandResult, OutputResult } from "@org-tools/types";
import { omitUnchangedAvatars, restoreRetainedAvatars } from "@/lib/modules/state";
import { AuthorizedProjectionService } from "@/server/authorized-projection";
import { assertActiveSession, withDatabaseTransaction } from "@/server/database";
import { authenticateRequest, json, withApi } from "@/server/http-api";
import { parseCommand } from "@/server/modules/state";
import {
  AuthorizationDeniedError,
  authorizeOrganizationReplacement,
} from "@/server/organization-authorization";
import {
  appendAuditEvent,
  OrganizationConflictError,
  OrganizationRepository,
} from "@/server/organization-repository";
import { mergeAuthorizedProjection } from "@/server/projection-merge";
import { readJson } from "@/server/request-security";

export const dynamic = "force-dynamic";

export const POST = (request: Request) =>
  withApi(async () => {
    const session = await authenticateRequest(request, { mutation: true });
    const command = parseCommand(await readJson(request));
    if (!("organization" in command)) {
      const action = command.type;
      const permission =
        action === "image.request" ? "editorImageExport.create" : "dataDownload.create";
      const allowed =
        session.role.systemKey === "superAdmin" ||
        session.account.directGrants.some(
          (grant) => grant.permission === permission && grant.scope === "all",
        );
      if (!allowed) throw new AuthorizationDeniedError();
      await withDatabaseTransaction(async (client) => {
        await assertActiveSession(client, session.account.id, session.sessionId);
        await appendAuditEvent(client, {
          action,
          actorAccountId: session.account.id,
          correlationId: crypto.randomUUID(),
          result: "allowed",
          targetIds: [],
        });
      });
      return json({ allowed: true } satisfies OutputResult);
    }
    const repository = new OrganizationRepository();
    const current = await repository.read();
    if (
      command.retainedAvatarIds &&
      (command.expectedOrganizationRevision !== current.revision ||
        command.expectedSecurityRevision !== current.securityRevision)
    )
      throw new OrganizationConflictError(current.revision, current.securityRevision);
    const candidate = repository.parseOrganization(
      command.organization,
      command.type === "organization.patch" ? "projection" : "complete",
    );
    const projectionService = new AuthorizedProjectionService();
    const [{ access, projection: baseline }, policies] = await Promise.all([
      projectionService.build({
        account: session.account,
        organization: current.organization,
        organizationRevision: current.revision,
        role: session.role,
        securityRevision: current.securityRevision,
      }),
      projectionService.readPolicies(),
    ]);
    if (command.type === "organization.replace" && !access.isSuperAdmin) {
      throw new AuthorizationDeniedError();
    }
    candidate.employees = restoreRetainedAvatars(
      candidate.employees,
      baseline.employees,
      command.retainedAvatarIds,
    );
    const organization =
      command.type === "organization.patch"
        ? mergeAuthorizedProjection({
            baseline,
            candidate,
            current: current.organization,
          })
        : candidate;
    authorizeOrganizationReplacement({
      access,
      account: session.account,
      candidate: organization,
      current: current.organization,
      policies,
      role: session.role,
    });
    const snapshot = await repository.replaceOrganization({
      actorAccountId: session.account.id,
      correlationId: crypto.randomUUID(),
      expectedRevision: command.expectedOrganizationRevision,
      expectedSecurityRevision: command.expectedSecurityRevision,
      organization,
      sessionId: session.sessionId,
      ...(access.isSuperAdmin && command.expectedOrganizationHash
        ? { expectedOrganizationHash: command.expectedOrganizationHash }
        : {}),
    });
    const { access: nextAccess, projection } = await new AuthorizedProjectionService().build({
      account: session.account,
      organization: snapshot.organization,
      organizationRevision: snapshot.revision,
      role: session.role,
      securityRevision: snapshot.securityRevision,
    });
    const compact = command.retainedAvatarIds
      ? omitUnchangedAvatars(projection.employees, baseline.employees, command.retainedAvatarIds)
      : null;
    const body: CommandResult = {
      access: nextAccess,
      organizationRevision: snapshot.revision,
      projection: compact ? { ...projection, employees: compact.employees } : projection,
      ...(compact?.retainedAvatarIds ? { retainedAvatarIds: compact.retainedAvatarIds } : {}),
      securityRevision: snapshot.securityRevision,
    };
    return json(body);
  }, request);
