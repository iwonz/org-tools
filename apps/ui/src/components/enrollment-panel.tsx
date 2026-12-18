"use client";

import type {
  AdminCommandResult,
  EnrollmentCommand,
  EnrollmentSettings,
  ProviderPreset,
  ProviderSettings,
} from "@org-tools/types";
import { PROVIDER_PRESETS } from "@org-tools/types/security";
import { useId, useState } from "react";
import { HiOutlineCheck, HiOutlineClipboardDocument, HiOutlinePlus } from "react-icons/hi2";
import { ProviderLogo, ProviderName, providerGuides } from "@/components/provider-brand";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUiText } from "@/i18n/use-ui-text";

type Provider = EnrollmentSettings["providers"][number];
type Controls = {
  busy: boolean;
  command: (data: EnrollmentCommand) => Promise<AdminCommandResult | null>;
};

function ProviderForm({
  provider,
  busy,
  command,
  close,
}: Controls & { provider: Provider | null; close: () => void }) {
  const t = useUiText();
  const prefix = useId();
  const [id] = useState(() => provider?.id ?? crypto.randomUUID());
  const redirect = provider?.redirect ?? `${window.location.origin}/oidc/callback/${id}`;
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [enabled, setEnabled] = useState(provider?.enabled ?? false);
  const [secret, setSecret] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [settings, setSettings] = useState<ProviderSettings>(() => ({
    preset: provider?.preset ?? "custom",
    name: provider?.name ?? "",
    issuer: provider?.issuer ?? "",
    client_id: provider?.client_id ?? "",
    scopes: provider?.scopes ?? "",
  }));
  const guide = providerGuides[settings.preset];
  const choose = (preset: ProviderPreset) => {
    if (settings.preset === preset) return;
    setSettings({
      ...settings,
      preset,
      name:
        !settings.name || settings.name === guide.name
          ? preset === "custom"
            ? ""
            : providerGuides[preset].name
          : settings.name,
    });
  };
  const save = async (value: EnrollmentCommand) => {
    setFailed(false);
    if (await command(value)) {
      setSecret("");
      close();
    } else setFailed(true);
  };
  const fields = [
    ["name", "Name", 80],
    ["issuer", "Issuer URL", 512],
    ["client_id", "Client ID", 256],
    ["scopes", "Additional scopes", 256],
  ] as const;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent className="max-w-3xl">
        <form
          className="flex max-h-[90dvh] min-w-0 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            void save({
              type: "provider.save",
              id,
              create: !provider,
              settings,
              secret,
              enabled,
            });
          }}
        >
          <DialogHeader>
            <DialogTitle>{provider ? t("Edit provider") : t("Add OIDC provider")}</DialogTitle>
            <DialogDescription>
              {t("Choose a provider and register this application in its console.")}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="grid gap-4 overflow-y-auto border-y border-border">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PROVIDER_PRESETS.map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  variant="secondary"
                  aria-pressed={settings.preset === preset}
                  className="h-11 justify-start gap-2 border border-transparent px-2 aria-pressed:border-signal aria-pressed:bg-signal/10"
                  onClick={() => choose(preset)}
                >
                  <ProviderLogo preset={preset} />
                  <span className="truncate">
                    <ProviderName preset={preset} />
                  </span>
                  {settings.preset === preset && (
                    <HiOutlineCheck className="ms-auto shrink-0 text-signal" />
                  )}
                </Button>
              ))}
            </div>
            <div className="grid gap-2 rounded-lg bg-muted/50 p-3 text-sm" aria-live="polite">
              <p className="font-semibold">{guide.name}</p>
              <ol className="list-decimal space-y-1 ps-5 break-words">
                <li>{t(guide.setup)}</li>
                <li>
                  {t(
                    "Use code flow with S256 PKCE, fragment response mode and client_secret_basic.",
                  )}
                </li>
                <li>{t(guide.claims)}</li>
              </ol>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${prefix}redirect`}>{t("Redirect URI")}</Label>
              <div className="flex gap-2">
                <Input
                  dir="ltr"
                  id={`${prefix}redirect`}
                  value={redirect}
                  readOnly
                  onFocus={(event) => event.target.select()}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(redirect);
                      setCopied(true);
                    } catch {
                      document.getElementById(`${prefix}redirect`)?.focus();
                    }
                  }}
                >
                  {copied ? <HiOutlineCheck /> : <HiOutlineClipboardDocument />}
                  {t(copied ? "Copied" : "Copy")}
                </Button>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {fields.map(([key, label, max]) => (
                <div key={key} className="grid gap-1.5">
                  <Label htmlFor={prefix + key}>{t(label)}</Label>
                  <Input
                    id={prefix + key}
                    dir={key === "name" ? "auto" : "ltr"}
                    placeholder={key === "issuer" ? guide.issuer : ""}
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
                  placeholder={
                    provider?.hasSecret ? t("Leave blank to keep the current secret") : ""
                  }
                  value={secret}
                  onChange={(event) => setSecret(event.target.value)}
                />
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              {t(
                "New users start as Employees. A Super Administrator can change their role in Users.",
              )}
            </p>
            <Label className="flex items-center gap-2 leading-snug">
              <Checkbox checked={enabled} onCheckedChange={(value) => setEnabled(value === true)} />
              {t("Enable provider")}
            </Label>
            {provider && (
              <p className="text-sm text-muted-foreground">
                {t("Saving signs out users of this provider.")}
              </p>
            )}
          </DialogBody>
          {failed && (
            <p role="alert" className="px-5 py-2 text-sm text-destructive">
              {t("Check the settings and linked accounts, then try again.")}
            </p>
          )}
          <DialogFooter className="flex-wrap">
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
                  confirm
                    ? void save({ type: "provider.delete", id: provider.id })
                    : setConfirm(true)
                }
              >
                {t(confirm ? "Confirm deletion" : "Delete")}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EnrollmentPanel({
  settings,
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
                  {provider?.name ?? t("Password")} · {t("Employee")}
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
            <HiOutlinePlus />
            {t("Add OIDC provider")}
          </Button>
        </div>
        {settings.providers.map((provider) => (
          <div key={provider.id} className="flex items-center gap-3 border-t border-border pt-3">
            <ProviderLogo preset={provider.preset} />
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
            busy={busy}
            close={() => setEditing(undefined)}
          />
        )}
      </section>
    </div>
  );
}
