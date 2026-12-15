"use client";

import type { EnrollmentSettings, ProviderSettings } from "@org-tools/types";
import { useId, useState } from "react";
import { HiOutlineArrowUp, HiOutlineTrash } from "react-icons/hi2";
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
import { useUiText } from "@/i18n/use-ui-text";

type Role = { id: string; name: string; system_key: string | null };
type Draft = Omit<ProviderSettings, "rules"> & {
  rules: (ProviderSettings["rules"][number] & { key: string })[];
};
type Provider = EnrollmentSettings["providers"][number];
type Controls = { busy: boolean; roles: Role[]; command: (data: object) => Promise<object | null> };

function RoleMenu({
  label,
  value,
  onChange,
  roles,
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  roles: Role[];
}) {
  const t = useUiText();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full min-w-0" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {roles.map((role) => (
          <SelectItem key={role.id} value={role.id}>
            {role.system_key === "employee"
              ? t("Employee")
              : role.system_key === "manager"
                ? t("Manager")
                : role.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ProviderForm({
  provider,
  roles,
  busy,
  command,
  close,
}: Controls & { provider: Provider | null; close: () => void }) {
  const t = useUiText();
  const prefix = useId();
  const [enabled, setEnabled] = useState(provider?.enabled ?? false);
  const [secret, setSecret] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [settings, setSettings] = useState<Draft>(() => ({
    name: provider?.name ?? "",
    issuer: provider?.issuer ?? "",
    client_id: provider?.client_id ?? "",
    scopes: provider?.scopes ?? "",
    groups_claim: provider?.groups_claim ?? "groups",
    fallback: provider?.fallback ?? roles.find((role) => role.system_key === "employee")?.id ?? "",
    rules: provider?.rules.map((rule) => ({ ...rule, key: crypto.randomUUID() })) ?? [],
  }));
  const changeRules = (rules: Draft["rules"]) => setSettings({ ...settings, rules });
  const changeRule = (index: number, patch: Partial<ProviderSettings["rules"][number]>) =>
    changeRules(settings.rules.map((r, i) => (index === i ? { ...r, ...patch } : r)));
  const moveUp = (index: number) => {
    const next = settings.rules.slice();
    const [item] = next.splice(index, 1);
    if (item) next.splice(index - 1, 0, item);
    changeRules(next);
  };
  const save = async (value: object) => {
    if (await command(value)) {
      setSecret("");
      close();
    }
  };
  const fields = [
    ["name", "Name", 80],
    ["issuer", "Issuer URL", 512],
    ["client_id", "Client ID", 256],
    ["scopes", "Additional scopes", 256],
    ["groups_claim", "Groups claim", 256],
  ] as const;
  return (
    <form
      className="grid gap-4 rounded-lg border border-border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save({
          type: "provider.save",
          id: provider?.id ?? null,
          settings: {
            ...settings,
            rules: settings.rules.map(({ group, roleId }) => ({ group, roleId })),
          },
          secret,
          enabled,
        });
      }}
    >
      <h3 className="font-semibold">{provider?.name ?? t("Add OIDC provider")}</h3>
      {provider && (
        <div className="grid gap-1.5">
          <Label htmlFor={`${prefix}redirect`}>{t("Redirect URI")}</Label>
          <Input
            dir="ltr"
            id={`${prefix}redirect`}
            value={provider.redirect}
            readOnly
            onFocus={(event) => event.target.select()}
          />
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {fields.map(([key, label, max]) => (
          <div key={key} className="grid gap-1.5">
            <Label htmlFor={prefix + key}>{t(label)}</Label>
            <Input
              id={prefix + key}
              dir={key === "name" ? "auto" : "ltr"}
              maxLength={max}
              required={key !== "scopes"}
              type={key === "issuer" ? "url" : "text"}
              readOnly={key === "issuer" && !!provider}
              value={settings[key]}
              onChange={(event) => setSettings({ ...settings, [key]: event.target.value })}
            />
          </div>
        ))}
        <div className="grid gap-1.5">
          <Label htmlFor={`${prefix}secret`}>{t("Client secret")}</Label>
          <Input
            type="password"
            autoComplete="new-password"
            id={`${prefix}secret`}
            maxLength={2048}
            required={
              (enabled && !provider?.hasSecret) ||
              (!!provider && settings.client_id !== provider.client_id)
            }
            placeholder={provider?.hasSecret ? t("Leave blank to keep the current secret") : ""}
            value={secret}
            onChange={(event) => setSecret(event.target.value)}
          />
        </div>
      </div>
      <div className="grid gap-1.5 md:max-w-sm">
        <Label>{t("Fallback role")}</Label>
        <RoleMenu
          roles={roles}
          label={t("Fallback role")}
          value={settings.fallback}
          onChange={(fallback) => setSettings({ ...settings, fallback })}
        />
      </div>
      <div className="grid gap-2">
        <p className="text-sm text-muted-foreground">
          {t("The first matching group sets the role. Otherwise the fallback applies.")}
        </p>
        {settings.rules.map((rule, i) => (
          <div
            key={rule.key}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] gap-2 items-center"
          >
            <Input
              aria-label={t("Group")}
              placeholder={t("Group")}
              value={rule.group}
              maxLength={256}
              required
              onChange={(event) => changeRule(i, { group: event.target.value })}
            />
            <RoleMenu
              roles={roles}
              label={t("Role")}
              value={rule.roleId}
              onChange={(roleId) => changeRule(i, { roleId })}
            />
            <Button
              type="button"
              disabled={!i}
              variant="ghost"
              aria-label={t("Move rule up")}
              onClick={() => moveUp(i)}
            >
              <HiOutlineArrowUp />
            </Button>
            <Button
              type="button"
              variant="ghost"
              aria-label={t("Remove")}
              onClick={() => changeRules(settings.rules.filter((_, j) => j !== i))}
            >
              <HiOutlineTrash />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="secondary"
          className="justify-self-start"
          disabled={settings.rules.length >= 64}
          onClick={() =>
            changeRules([
              ...settings.rules,
              { key: crypto.randomUUID(), group: "", roleId: settings.fallback },
            ])
          }
        >
          {t("Add group rule")}
        </Button>
      </div>
      <Label className="flex items-center gap-2 leading-snug">
        <Checkbox checked={enabled} onCheckedChange={(value) => setEnabled(value === true)} />
        {t("Enable provider")}
      </Label>
      <p className="text-sm text-muted-foreground">
        {t(
          provider
            ? "Saving signs out users of this provider."
            : "Save first to get the redirect URI.",
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {t("Save")}
        </Button>
        <Button type="button" variant="secondary" onClick={close}>
          {t("Cancel")}
        </Button>
        {provider && (
          <Button
            type="button"
            className="ms-auto"
            disabled={busy}
            variant="ghost"
            onClick={() =>
              confirm ? void save({ type: "provider.delete", id: provider.id }) : setConfirm(true)
            }
          >
            {t(confirm ? "Confirm deletion" : "Delete")}
          </Button>
        )}
      </div>
    </form>
  );
}

export function EnrollmentPanel({
  settings,
  roles,
  command,
  busy,
}: { settings: EnrollmentSettings } & Controls) {
  const t = useUiText();
  const [manual, setManual] = useState(settings.manual);
  const [approval, setApproval] = useState(settings.approval);
  const [editing, setEditing] = useState<Provider | null | undefined>(undefined);
  return (
    <div className="grid gap-5">
      <section className="grid gap-4 rounded-lg border border-border p-4">
        <h2 className="font-semibold">{t("Registration")}</h2>
        <Label className="flex items-center gap-2 leading-snug">
          <Checkbox checked={manual} onCheckedChange={(value) => setManual(value === true)} />
          {t("Allow password registration")}
        </Label>
        <Label className="flex items-center gap-2 leading-snug">
          <Checkbox checked={approval} onCheckedChange={(value) => setApproval(value === true)} />
          {t("Require Super Administrator approval for password and OIDC registrations")}
        </Label>
        {manual && !approval && (
          <p className="text-sm text-destructive">
            {t("Anyone can join as an Employee. Existing cards require review.")}
          </p>
        )}
        <Button
          className="justify-self-start"
          disabled={busy || (manual === settings.manual && approval === settings.approval)}
          onClick={() => void command({ type: "registration.policy", manual, approval })}
        >
          {t("Save")}
        </Button>
      </section>
      <section className="rounded-lg border border-border p-4">
        <h2 className="mb-3 font-semibold">{t("Pending registrations")}</h2>
        {!settings.requests.length ? (
          <p className="text-sm text-muted-foreground">{t("No pending registrations")}</p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("Verify password applicants before approving. Their email is unverified.")}
          </p>
        )}
        {settings.requests.map((request) => {
          const provider = settings.providers.find((item) => item.id === request.provider_id);
          const role = roles.find((item) => item.id === request.role_id);
          const decide = (approve: boolean) =>
            void command({ type: "registration.decide", id: request.id, approve });
          return (
            <div
              key={request.id}
              className="flex flex-wrap gap-2 items-center border-t border-border py-3"
            >
              <div className="min-w-0 flex-1 text-sm break-words">
                <p className="font-medium">{request.email}</p>
                <p>
                  {request.first_name} {request.last_name}
                </p>
                <p className="text-muted-foreground">
                  {provider?.name ?? t("Password")} · {role?.name}
                </p>
              </div>
              <Button
                size="sm"
                disabled={busy || provider?.enabled === false}
                onClick={() => decide(true)}
              >
                {t("Approve")}
              </Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => decide(false)}>
                {t("Reject")}
              </Button>
            </div>
          );
        })}
      </section>
      <section className="grid gap-3 rounded-lg border border-border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{t("OIDC providers")}</h2>
          <Button
            variant="secondary"
            disabled={editing !== undefined}
            onClick={() => setEditing(null)}
          >
            {t("Add OIDC provider")}
          </Button>
        </div>
        {settings.providers.map((provider) => (
          <div key={provider.id} className="flex items-center gap-3 border-t border-border pt-3">
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium">
                {provider.name} · {t(provider.enabled ? "Active" : "Disabled")}
              </p>
              <p className="truncate text-muted-foreground" dir="ltr">
                {provider.issuer}
              </p>
              <p className="text-muted-foreground break-all">
                {t("Redirect URI")} <bdi>{provider.redirect}</bdi>
              </p>
            </div>
            <Button
              variant="secondary"
              disabled={editing !== undefined}
              onClick={() => setEditing(provider)}
            >
              {t("Edit")}
            </Button>
          </div>
        ))}
        {editing !== undefined && (
          <ProviderForm
            provider={editing}
            command={command}
            roles={roles.filter((role) => role.system_key !== "superAdmin")}
            busy={busy}
            close={() => setEditing(undefined)}
          />
        )}
      </section>
    </div>
  );
}
