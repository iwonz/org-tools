"use client";

import type { Permission, PermissionGrant, PermissionScope } from "@org-tools/types";
import { ASSIGNABLE_PERMISSIONS, PERMISSION_SCOPES } from "@org-tools/types/security";
import { useCallback, useEffect, useState } from "react";
import {
  HiOutlineArchiveBoxArrowDown,
  HiOutlineArrowPath,
  HiOutlineClipboardDocumentList,
  HiOutlineIdentification,
  HiOutlineKey,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineShieldCheck,
  HiOutlineTrash,
  HiOutlineUsers,
  HiOutlineXMark,
} from "react-icons/hi2";
import { AccessEditor } from "@/components/access-editor";
import type { AdminAccount, AdminData, AdminRole } from "@/components/admin-data";
import { AuditLog } from "@/components/audit-log";
import { useAuth } from "@/components/auth-context";
import { BackupRestorePanel } from "@/components/backup-restore-panel";
import { EnrollmentPanel } from "@/components/enrollment-panel";
import { useAppLocale } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PERMISSION_LABEL_KEYS, PERMISSION_SCOPE_LABEL_KEYS } from "@/i18n/security-labels";
import { useUiText } from "@/i18n/use-ui-text";

function GrantEditor({
  disabled = false,
  grants,
  onChange,
}: {
  disabled?: boolean;
  grants: PermissionGrant[];
  onChange: (grants: PermissionGrant[]) => void;
}) {
  const t = useUiText();
  const add = () => {
    const permission = ASSIGNABLE_PERMISSIONS.find(
      (candidate) => !grants.some((grant) => grant.permission === candidate),
    );
    if (!permission) return;
    onChange([...grants, { permission, scope: PERMISSION_SCOPES[permission][0] ?? "all" }]);
  };
  return (
    <div className="grid gap-2">
      {grants.map((grant, index) => (
        <div
          className="grid grid-cols-[minmax(0,1fr)_minmax(8rem,0.45fr)_auto] gap-2"
          key={grant.permission}
        >
          <Select
            disabled={disabled}
            onValueChange={(permission: Permission) => {
              const next = [...grants];
              next[index] = {
                permission,
                scope: PERMISSION_SCOPES[permission][0] ?? "all",
              };
              onChange(next);
            }}
            value={grant.permission}
          >
            <SelectTrigger aria-label={t("Permission")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ASSIGNABLE_PERMISSIONS.map((permission) => (
                <SelectItem
                  disabled={grants.some(
                    (candidate, candidateIndex) =>
                      candidateIndex !== index && candidate.permission === permission,
                  )}
                  key={permission}
                  value={permission}
                >
                  {t(PERMISSION_LABEL_KEYS[permission])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            disabled={disabled}
            onValueChange={(scope: PermissionScope) => {
              const next = [...grants];
              next[index] = { ...grant, scope };
              onChange(next);
            }}
            value={grant.scope}
          >
            <SelectTrigger aria-label={t("Scope")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERMISSION_SCOPES[grant.permission].map((scope) => (
                <SelectItem key={scope} value={scope}>
                  {t(PERMISSION_SCOPE_LABEL_KEYS[scope])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            aria-label={t("Remove permission")}
            disabled={disabled}
            onClick={() => onChange(grants.filter((_, candidateIndex) => candidateIndex !== index))}
            size="icon"
            type="button"
            variant="ghost"
          >
            <HiOutlineXMark />
          </Button>
        </div>
      ))}
      <Button
        className="w-fit"
        disabled={disabled || grants.length === ASSIGNABLE_PERMISSIONS.length}
        onClick={add}
        size="sm"
        type="button"
        variant="secondary"
      >
        <HiOutlinePlus />
        {t("Add permission")}
      </Button>
    </div>
  );
}

function UserEditor({
  account,
  command,
  roles,
}: {
  account: AdminAccount;
  command: (value: object) => Promise<{ temporaryPassword?: string } | null>;
  roles: AdminRole[];
}) {
  const t = useUiText();
  const [editing, setEditing] = useState(false);
  const [roleId, setRoleId] = useState(account.role_id);
  const [grants, setGrants] = useState(account.direct_grants);
  const [newEmail, setNewEmail] = useState(account.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);
  const selectedRole = roles.find((role) => role.id === roleId);
  return (
    <article className="grid gap-3 border-t border-border p-4 first:border-t-0">
      <div className="flex flex-wrap items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-strong font-semibold text-accent-foreground"
        >
          {Array.from(account.email)[0]?.toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{account.email}</p>
          <p className="text-xs text-muted-foreground">
            {roles.find((role) => role.id === account.role_id)?.name} ·{" "}
            {t(account.status === "active" ? "Active" : "Disabled")}
            {account.must_change_password ? ` · ${t("Password change required")}` : ""}
          </p>
        </div>
        <Button
          onClick={() => setEditing((value) => !value)}
          size="sm"
          type="button"
          variant="secondary"
        >
          <HiOutlinePencilSquare />
          {t("Edit")}
        </Button>
      </div>
      {editing && (
        <div className="grid gap-4 rounded-md bg-muted/40 p-3">
          <div className="grid gap-2 md:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>{t("Role")}</Label>
              <Select onValueChange={setRoleId} value={roleId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {roles
                    .filter((role) => account.hasPassword || role.system_key !== "superAdmin")
                    .map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        {role.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>{t("Effective access")}</Label>
              <p className="rounded-md border border-border bg-background px-3 py-2 text-sm text-muted-foreground">
                {selectedRole?.grants.length ?? 0} + {grants.length}
              </p>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>{t("Additional permissions")}</Label>
            <GrantEditor grants={grants} onChange={setGrants} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() =>
                void command({
                  accountId: account.id,
                  directGrants: grants,
                  roleId,
                  type: "user.access.update",
                }).then(() => setEditing(false))
              }
              size="sm"
              type="button"
            >
              {t("Save")}
            </Button>
            {account.hasPassword && (
              <Button
                onClick={() =>
                  void command({ accountId: account.id, type: "user.password.reset" }).then(
                    (result) => setTemporaryPassword(result?.temporaryPassword ?? null),
                  )
                }
                size="sm"
                type="button"
                variant="secondary"
              >
                {t("Reset password")}
              </Button>
            )}
            <Button
              onClick={() => void command({ accountId: account.id, type: "user.sessions.revoke" })}
              size="sm"
              type="button"
              variant="secondary"
            >
              {t("Revoke sessions")}
            </Button>
            <Button
              onClick={() =>
                void command({
                  accountId: account.id,
                  active: account.status !== "active",
                  type: "user.active.update",
                })
              }
              size="sm"
              type="button"
              variant="secondary"
            >
              {t(account.status === "active" ? "Deactivate" : "Activate")}
            </Button>
          </div>
          {account.employee_id && (
            <div className="grid gap-2 border-t border-border pt-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
              <div className="grid gap-1.5">
                <Label htmlFor={`email-${account.id}`}>{t("Linked account email")}</Label>
                <Input
                  id={`email-${account.id}`}
                  onChange={(event) => setNewEmail(event.target.value)}
                  value={newEmail}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`password-${account.id}`}>{t("Administrator password")}</Label>
                <Input
                  id={`password-${account.id}`}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  type="password"
                  value={currentPassword}
                />
              </div>
              <Button
                disabled={currentPassword.length < 15}
                onClick={() =>
                  void command({
                    accountId: account.id,
                    currentPassword,
                    email: newEmail,
                    type: "user.email.update",
                  }).then(() => setCurrentPassword(""))
                }
                size="sm"
                type="button"
              >
                {t("Update email")}
              </Button>
            </div>
          )}
          {temporaryPassword && (
            <div className="rounded-md border border-border bg-background p-3 text-sm">
              <strong>{t("Temporary password")}:</strong> <code>{temporaryPassword}</code>
              <p className="mt-1 text-muted-foreground">{t("This password is shown only once.")}</p>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function RoleEditor({
  command,
  role,
}: {
  command: (value: object) => Promise<{ temporaryPassword?: string } | null>;
  role?: AdminRole;
}) {
  const t = useUiText();
  const [editing, setEditing] = useState(!role);
  const [name, setName] = useState(role?.name ?? "");
  const [grants, setGrants] = useState(role?.grants ?? []);
  const immutable = role?.system_key === "superAdmin";
  if (!editing && role) {
    return (
      <article className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">{role.name}</h2>
            <p className="text-sm text-muted-foreground">
              {role.account_count} · {role.grants.length}
            </p>
          </div>
          {!immutable && (
            <Button onClick={() => setEditing(true)} size="sm" type="button" variant="secondary">
              <HiOutlinePencilSquare />
              {t("Edit")}
            </Button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {role.grants.map((grant) => (
            <span
              className="rounded bg-muted px-2 py-1 text-xs"
              key={`${grant.permission}:${grant.scope}`}
            >
              {t(PERMISSION_LABEL_KEYS[grant.permission])} ·{" "}
              {t(PERMISSION_SCOPE_LABEL_KEYS[grant.scope])}
            </span>
          ))}
        </div>
      </article>
    );
  }
  return (
    <article className="grid gap-3 rounded-xl border border-border bg-card p-4">
      <div className="grid gap-1.5">
        <Label>{t("Role name")}</Label>
        <Input
          disabled={immutable}
          onChange={(event) => setName(event.target.value)}
          value={name}
        />
      </div>
      <GrantEditor disabled={immutable} grants={grants} onChange={setGrants} />
      {!immutable && (
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!name.trim()}
            onClick={() =>
              void command(
                role
                  ? { grants, name, roleId: role.id, type: "role.update" }
                  : { grants, name, type: "role.create" },
              ).then(() => role && setEditing(false))
            }
            size="sm"
            type="button"
          >
            {t("Save")}
          </Button>
          {role && (
            <Button
              onClick={() => {
                setName(role.name);
                setGrants(role.grants);
                setEditing(false);
              }}
              size="sm"
              type="button"
              variant="secondary"
            >
              {t("Cancel")}
            </Button>
          )}
          {role && (
            <Button
              disabled={role.account_count !== 0 || role.grants.length !== 0}
              onClick={() => void command({ roleId: role.id, type: "role.delete" })}
              size="sm"
              type="button"
              variant="destructive"
            >
              <HiOutlineTrash />
              {t("Delete")}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

export function AdministrationTab() {
  const { locale } = useAppLocale();
  const auth = useAuth();
  const t = useUiText();
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState(false);
  const [commandError, setCommandError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [employeeId, setEmployeeId] = useState("none");
  const [roleId, setRoleId] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const value = (await response.json()) as AdminData;
      setData(value);
      setRoleId(
        (current) =>
          current ||
          value.roles.find((role) => role.system_key === "employee")?.id ||
          value.roles[0]?.id ||
          "",
      );
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => void load(), [load]);

  const command = useCallback(
    async (value: object) => {
      if (!auth.csrfToken) return null;
      setBusy(true);
      setCommandError(false);
      try {
        const response = await fetch("/api/admin", {
          body: JSON.stringify(value),
          headers: {
            "Content-Type": "application/json",
            "X-Org-Tools-CSRF": auth.csrfToken,
          },
          method: "POST",
        });
        if (!response.ok) throw new Error();
        const result = (await response.json()) as { temporaryPassword?: string };
        await load();
        return result;
      } catch {
        setCommandError(true);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [auth.csrfToken, load],
  );

  const selectedRole = data?.roles.find((role) => role.id === roleId);
  const linkedEmployeeIds = new Set(
    data?.accounts.flatMap((account) => (account.employee_id ? [account.employee_id] : [])) ?? [],
  );
  const availableEmployees =
    data?.employees.filter(
      (employee) => employee.normalized_email && !linkedEmployeeIds.has(employee.id),
    ) ?? [];

  if (!data) {
    return (
      <div className="flex flex-1 items-center justify-center" role={error ? "alert" : "status"}>
        {error ? (
          <Button onClick={() => void load()} variant="secondary">
            <HiOutlineArrowPath />
            {t("Retry")}
          </Button>
        ) : (
          t("Loading")
        )}
      </div>
    );
  }

  return (
    <div
      aria-busy={busy}
      className="min-h-0 flex-1 overflow-auto px-4 pb-5 md:px-6"
      data-demo-id="administration-tab"
    >
      {commandError && (
        <div
          className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {t("The action could not be completed.")}
        </div>
      )}
      <Tabs defaultValue="users" dir={locale === "ar" ? "rtl" : "ltr"}>
        <TabsList
          className="workspace-tabs h-14 w-full justify-start gap-2 overflow-x-auto border-b"
          data-demo-id="administration-tabs-list"
        >
          <TabsTrigger value="users">
            <HiOutlineUsers aria-hidden="true" className="size-4 shrink-0" />
            {t("Users")}
          </TabsTrigger>
          <TabsTrigger value="roles">
            <HiOutlineIdentification aria-hidden="true" className="size-4 shrink-0" />
            {t("Roles")}
          </TabsTrigger>
          <TabsTrigger value="access">
            <HiOutlineShieldCheck aria-hidden="true" className="size-4 shrink-0" />
            {t("Access")}
          </TabsTrigger>
          <TabsTrigger value="audit">
            <HiOutlineClipboardDocumentList aria-hidden="true" className="size-4 shrink-0" />
            {t("Audit")}
          </TabsTrigger>
          <TabsTrigger value="backup">
            <HiOutlineArchiveBoxArrowDown aria-hidden="true" className="size-4 shrink-0" />
            {t("Backup and Restore")}
          </TabsTrigger>
          <TabsTrigger value="registration">
            <HiOutlineKey aria-hidden="true" className="size-4 shrink-0" />
            {t("Registration")}
            {data.enrollment.requests.length > 0 && (
              <span className="rounded-full bg-signal px-1.5 text-xs text-background">
                {data.enrollment.requests.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>
        <TabsContent className="mt-5" value="registration">
          <EnrollmentPanel settings={data.enrollment} command={command} busy={busy} />
        </TabsContent>
        <TabsContent className="mt-5 grid gap-5" value="users">
          <section className="grid gap-4 rounded-xl border border-border bg-card p-4">
            <h2 className="font-semibold">{t("Create user")}</h2>
            <div className="grid gap-3 md:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="admin-email">{t("Email")}</Label>
                <Input
                  id="admin-email"
                  onChange={(event) => setEmail(event.target.value)}
                  value={email}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("Employee")}</Label>
                <Select
                  onValueChange={(value) => {
                    setEmployeeId(value);
                    const employee = availableEmployees.find((candidate) => candidate.id === value);
                    if (employee?.normalized_email) setEmail(employee.normalized_email);
                  }}
                  value={employeeId}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("No Employee")}</SelectItem>
                    {availableEmployees.map((employee) => (
                      <SelectItem key={employee.id} value={employee.id}>
                        {employee.label} · {employee.normalized_email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>{t("Role")}</Label>
                <Select onValueChange={setRoleId} value={roleId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {data.roles.map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        {role.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button
              className="w-fit"
              disabled={
                busy ||
                !email ||
                !roleId ||
                (selectedRole?.system_key !== "superAdmin" && employeeId === "none")
              }
              onClick={() =>
                void command({
                  employeeId: employeeId === "none" ? null : employeeId,
                  email,
                  roleId,
                  type: "user.create",
                }).then((result) => setTemporaryPassword(result?.temporaryPassword ?? null))
              }
            >
              <HiOutlinePlus />
              {t("Create user")}
            </Button>
            {temporaryPassword && (
              <div className="rounded-md bg-muted p-3 text-sm">
                <strong>{t("Temporary password")}:</strong> <code>{temporaryPassword}</code>
                <p className="mt-1 text-muted-foreground">
                  {t("This password is shown only once.")}
                </p>
              </div>
            )}
          </section>
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            {data.accounts.map((account) => (
              <UserEditor account={account} command={command} key={account.id} roles={data.roles} />
            ))}
          </section>
        </TabsContent>
        <TabsContent className="mt-5 grid gap-4" value="roles">
          <RoleEditor command={command} />
          {data.roles.map((role) => (
            <RoleEditor command={command} key={role.id} role={role} />
          ))}
        </TabsContent>
        <TabsContent className="mt-5" value="access">
          <AccessEditor command={command} data={data} busy={busy} />
        </TabsContent>
        <TabsContent className="mt-5" value="audit">
          <AuditLog data={data} />
        </TabsContent>
        <TabsContent className="mt-5" value="backup">
          <BackupRestorePanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
