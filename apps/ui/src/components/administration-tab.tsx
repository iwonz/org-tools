"use client";

import type { PermissionGrant } from "@org-tools/types";
import { ASSIGNABLE_PERMISSIONS } from "@org-tools/types/security";
import { useCallback, useEffect, useId, useState } from "react";
import {
  HiOutlineArchiveBoxArrowDown,
  HiOutlineArrowPath,
  HiOutlineClipboardDocumentList,
  HiOutlineIdentification,
  HiOutlineKey,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineShieldCheck,
  HiOutlineUsers,
} from "react-icons/hi2";
import { AccessEditor } from "@/components/access-editor";
import type { AdminAccount, AdminData, AdminRole } from "@/components/admin-data";
import { AuditLog } from "@/components/audit-log";
import { useAuth } from "@/components/auth-context";
import { BackupRestorePanel } from "@/components/backup-restore-panel";
import { EnrollmentPanel } from "@/components/enrollment-panel";
import { useAppLocale } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { hasValidPasswordLength } from "@/lib/password-policy";

function GrantEditor({
  grants,
  onChange,
}: {
  grants: PermissionGrant[];
  onChange: (grants: PermissionGrant[]) => void;
}) {
  const id = useId();
  const t = useUiText();
  return (
    <div className="grid gap-2 rounded-lg border bg-card p-3 text-sm md:grid-cols-2">
      {ASSIGNABLE_PERMISSIONS.map((permission) => {
        const existing = grants.filter((g) => g.permission === permission);
        const resourceOnly = [
          "employee.update",
          "unit.update",
          "view.update",
          "staffingSlot.update",
        ].includes(permission);
        if (!existing.length && (resourceOnly || permission.endsWith(".read"))) return null;
        return (
          <label htmlFor={id + permission} className="flex items-center gap-2" key={permission}>
            <Checkbox
              id={id + permission}
              checked={!!existing.length}
              onCheckedChange={(checked) =>
                onChange(
                  checked === true
                    ? [...grants, { permission, scope: "all" }]
                    : grants.filter((g) => g.permission !== permission),
                )
              }
            />
            <span>
              {t(PERMISSION_LABEL_KEYS[permission])}
              {existing.length > 0 && (
                <small className="block text-muted-foreground">
                  {existing.map((g) => t(PERMISSION_SCOPE_LABEL_KEYS[g.scope])).join(", ")}
                </small>
              )}
            </span>
          </label>
        );
      })}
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
            {t(
              roles.find((role) => role.id === account.role_id)?.system_key === "superAdmin"
                ? "Super Administrator"
                : "Employee",
            )}{" "}
            · {t(account.status === "active" ? "Active" : "Disabled")}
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
                        {t(role.system_key === "superAdmin" ? "Super Administrator" : "Employee")}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>{t("Effective access")}</Label>
              <p className="rounded-md border border-border bg-background px-3 py-2 text-sm text-muted-foreground">
                {selectedRole?.system_key === "superAdmin"
                  ? t("Full access to all resources and administration.")
                  : t("Employee") + " + " + grants.length}
              </p>
            </div>
          </div>
          {selectedRole?.system_key !== "superAdmin" && (
            <div className="grid gap-1.5">
              <Label>{t("Additional permissions")}</Label>
              <GrantEditor grants={grants} onChange={setGrants} />
            </div>
          )}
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
                disabled={!hasValidPasswordLength(currentPassword)}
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

function RoleCard({ role }: { role: AdminRole }) {
  const t = useUiText();
  const admin = role.system_key === "superAdmin";
  return (
    <article className="grid gap-3 rounded-xl border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          {admin ? <HiOutlineShieldCheck /> : <HiOutlineUsers />}
          {t(admin ? "Super Administrator" : "Employee")}
        </h2>
        <span className="rounded-lg bg-muted px-2 py-1 text-xs">
          {t("Users")} · {role.account_count}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        {t(
          admin
            ? "Full access to all resources and administration."
            : "Reading follows resource rules. Assign individual operations in Users.",
        )}
      </p>
      {!!role.grants.length && (
        <div className="flex flex-wrap gap-2">
          {role.grants.map((grant) => (
            <span className="rounded-md border px-2 py-1 text-xs" key={grant.permission}>
              {t(PERMISSION_LABEL_KEYS[grant.permission])}
            </span>
          ))}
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
                        {t(role.system_key === "superAdmin" ? "Super Administrator" : "Employee")}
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
          {data.roles.map((role) => (
            <RoleCard key={role.id} role={role} />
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
