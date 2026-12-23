import { isDeepStrictEqual } from "node:util";
import type { CommandResult, OutputResult, TargetedResult } from "@org-tools/types";
import { hydrateAuthorizedEmployee } from "@/lib/authorized-projection-client";
import {
  omitUnchangedAvatars,
  overlayRecord,
  overlayView,
  restoreRetainedAvatars,
  singleEdit,
  viewChange,
} from "@/lib/modules/state";
import { AuthorizedProjectionService } from "@/server/authorized-projection";
import { assertActiveSession, withDatabaseTransaction } from "@/server/database";
import { authenticateRequest, json, withApi } from "@/server/http-api";
import { prepareEmployeeImport } from "@/server/modules/employees";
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
    if (command.type === "employee.import") {
      if (session.role.systemKey !== "superAdmin") throw new AuthorizationDeniedError();
      const repository = new OrganizationRepository();
      const current = await repository.read();
      if (
        current.revision !== command.expectedOrganizationRevision ||
        current.securityRevision !== command.expectedSecurityRevision
      )
        throw new OrganizationConflictError(current.revision, current.securityRevision);
      const { employees, created, updated } = prepareEmployeeImport(command, current.organization);
      await repository.replaceOrganization({
        checkedBase: current,
        requireSuperAdmin: true,
        expectedRevision: command.expectedOrganizationRevision,
        expectedSecurityRevision: command.expectedSecurityRevision,
        actorAccountId: session.account.id,
        sessionId: session.sessionId,
        correlationId: crypto.randomUUID(),
        organization: { ...current.organization, employees },
      });
      return json({ created, updated });
    }
    if (command.type === "organization.move") {
      if (session.role.systemKey !== "superAdmin") throw new AuthorizationDeniedError();
      const result = await new OrganizationRepository().moveUnit({
        actorAccountId: session.account.id,
        sessionId: session.sessionId,
        move: command.move,
        expectedRevision: command.expectedOrganizationRevision,
        expectedSecurityRevision: command.expectedSecurityRevision,
      });
      return json(result satisfies TargetedResult);
    }
    if (!("expectedOrganizationRevision" in command)) {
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
    const targeted = command.type === "organization.edit" || command.type === "organization.view";
    const retained = targeted ? undefined : command.retainedAvatarIds;
    if (
      (targeted || retained) &&
      (command.expectedOrganizationRevision !== current.revision ||
        command.expectedSecurityRevision !== current.securityRevision)
    )
      throw new OrganizationConflictError(current.revision, current.securityRevision);
    const projectionService = new AuthorizedProjectionService();
    const [{ access, projection: baseline }, policies] = await Promise.all([
      projectionService.build({
        account: session.account,
        organization: current.organization,
        cacheEpoch: current.cacheEpoch,
        organizationRevision: current.revision,
        role: session.role,
        securityRevision: current.securityRevision,
      }),
      projectionService.readPolicies(),
    ]);
    if (command.type === "organization.replace" && !access.isSuperAdmin) {
      throw new AuthorizationDeniedError();
    }
    const patch = command.type === "organization.patch" || (targeted && !access.isSuperAdmin);
    const origin =
      targeted && patch
        ? { ...baseline, employees: baseline.employees.map(hydrateAuthorizedEmployee) }
        : current.organization;
    const candidate = repository.parseOrganization(
      command.type === "organization.view"
        ? overlayView(origin, command.change)
        : command.type === "organization.edit"
          ? overlayRecord(origin, command.edit)
          : command.organization,
      patch ? "projection" : "complete",
    );
    candidate.employees = restoreRetainedAvatars(candidate.employees, baseline.employees, retained);
    const organization = patch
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
      ...(targeted ? { checkedBase: current } : {}),
      ...(access.isSuperAdmin && !targeted && command.expectedOrganizationHash
        ? { expectedOrganizationHash: command.expectedOrganizationHash }
        : {}),
    });
    const { access: nextAccess, projection } = await new AuthorizedProjectionService().build({
      account: session.account,
      organization: snapshot.organization,
      cacheEpoch: snapshot.cacheEpoch,
      organizationRevision: snapshot.revision,
      role: session.role,
      securityRevision: snapshot.securityRevision,
    });
    if (targeted) {
      const edit = isDeepStrictEqual(access, nextAccess) ? singleEdit(baseline, projection) : null;
      if (edit?.collection === "views" && command.type === "organization.view") {
        const prev = baseline.views[edit.index],
          next = projection.views[edit.index];
        const change = prev && next && viewChange(prev, next, edit.index);
        if (change)
          return json({
            change,
            organizationRevision: snapshot.revision,
            securityRevision: snapshot.securityRevision,
          } satisfies TargetedResult);
      }
      if (edit)
        return json({
          edit,
          access: nextAccess,
          organizationRevision: snapshot.revision,
          securityRevision: snapshot.securityRevision,
        } satisfies TargetedResult);
    }
    const compact = retained
      ? omitUnchangedAvatars(projection.employees, baseline.employees, retained)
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
