import type {
  AccountUiState,
  AdminCommand,
  AdminCommandResult,
  AdminData,
  CommandResult,
  EmployeeImportCommand,
  OrganizationCommand,
  OutputCommand,
  OutputResult,
  SessionBootstrap,
  TargetedCommand,
  TargetedResult,
  UiReadResult,
  UiWriteResult,
} from "@org-tools/types";

type Result<T> = { ok: true; value: T } | { ok: false; status: number };

async function request<T>(path: string, options: RequestInit): Promise<Result<T>> {
  const response = await fetch(path, options);
  if (!response.ok) return { ok: false, status: response.status };
  return { ok: true, value: (await response.json()) as T };
}

function mutation(
  token: string,
  body:
    | EmployeeImportCommand
    | AdminCommand
    | OrganizationCommand
    | TargetedCommand
    | OutputCommand
    | AccountUiState,
  method = "POST",
): RequestInit {
  if (!token) throw new Error("Session required");
  return {
    body: JSON.stringify(body),
    method,
    headers: { "Content-Type": "application/json", "X-Org-Tools-CSRF": token },
  };
}

export const sendOrganizationCommand = (
  token: string,
  command: OrganizationCommand | TargetedCommand,
) => request<CommandResult | TargetedResult>("/api/commands", mutation(token, command));

export const sendEmployeeImport = (token: string, command: EmployeeImportCommand) =>
  request<{ created: number; updated: number }>("/api/commands", mutation(token, command));

export const writeAccountUi = (token: string, ui: AccountUiState) =>
  request<UiWriteResult>("/api/ui", mutation(token, ui, "PUT"));

export async function authorizeOutput(token: string, type: OutputCommand["type"]) {
  const result = await request<OutputResult>("/api/commands", mutation(token, { type }));
  if (!result.ok || result.value?.allowed !== true) throw new Error("Export unavailable");
}

export const sendAdminCommand = (token: string, command: AdminCommand) =>
  request<AdminCommandResult>("/api/admin", mutation(token, command));

export const readAdministration = () => request<AdminData>("/api/admin", { cache: "no-store" });

export async function reconcilePreferences(baseline: SessionBootstrap): Promise<SessionBootstrap> {
  const result = await request<UiReadResult>("/api/ui", { cache: "no-store" });
  if (!result.ok) throw new Error("preferences_read_failed");
  const { accountId, organizationRevision, securityRevision, ui } = result.value;
  if (
    accountId !== baseline.account.id ||
    organizationRevision !== baseline.organizationRevision ||
    securityRevision !== baseline.securityRevision
  )
    return readSessionBootstrap();
  return { ...baseline, ui };
}

export async function readSessionBootstrap() {
  const result = await request<SessionBootstrap>("/api/session", { cache: "no-store" });
  if (!result.ok) throw new Error("session_read_failed");
  return result.value;
}
