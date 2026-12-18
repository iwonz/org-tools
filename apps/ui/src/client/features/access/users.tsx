import type {
  AdminAccount,
  AdminCommand,
  AdminCommandResult,
  AdminData,
  AdminRole,
  PermissionGrant,
} from "@org-tools/types";

import { ASSIGNABLE_PERMISSIONS } from "@org-tools/types/security";
import { useId, useState } from "react";
import { HiOutlinePencilSquare, HiOutlinePlus } from "react-icons/hi2";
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
  command: (value: AdminCommand) => Promise<AdminCommandResult | null>;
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
          onClick={() => {
            setCurrentPassword("");
            setTemporaryPassword(null);
            setEditing((value) => !value);
          }}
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
                  : `${t("Employee")} + ${grants.length}`}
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
                }).then((result) => {
                  if (result) setEditing(false);
                })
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

export function UsersPanel({
  data,
  command,
  busy,
}: {
  data: AdminData;
  command: (value: AdminCommand) => Promise<AdminCommandResult | null>;
  busy: boolean;
}) {
  const t = useUiText();
  const [email, setEmail] = useState("");
  const [employeeId, setEmployeeId] = useState("none");
  const [roleId, setRoleId] = useState(
    () => data.roles.find((role) => role.system_key === "employee")?.id ?? "",
  );
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);

  const selectedRole = data.roles.find((role) => role.id === roleId);
  const linkedEmployeeIds = new Set(
    data.accounts.flatMap((account) => (account.employee_id ? [account.employee_id] : [])),
  );
  const availableEmployees = data.employees.filter(
    (employee) => employee.normalized_email && !linkedEmployeeIds.has(employee.id),
  );

  return (
    <div className="contents" inert={busy}>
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
            }).then((result) => {
              if (result) {
                setTemporaryPassword(result.temporaryPassword ?? null);
                setEmail("");
                setEmployeeId("none");
              }
            })
          }
        >
          <HiOutlinePlus />
          {t("Create user")}
        </Button>
        {temporaryPassword && (
          <div className="rounded-md bg-muted p-3 text-sm">
            <strong>{t("Temporary password")}:</strong> <code>{temporaryPassword}</code>
            <p className="mt-1 text-muted-foreground">{t("This password is shown only once.")}</p>
          </div>
        )}
      </section>
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        {data.accounts.map((account) => (
          <UserEditor account={account} command={command} key={account.id} roles={data.roles} />
        ))}
      </section>
    </div>
  );
}
