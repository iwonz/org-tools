"use client";

import type { SignInMethod } from "@org-tools/types";
import { useEffect, useId, useState } from "react";
import { HiOutlineArrowTopRightOnSquare, HiOutlineKey, HiOutlineLink } from "react-icons/hi2";
import { FactorSettings } from "@/client/features/identity";
import { requestJson, useAuth } from "@/components/auth-context";
import { ProviderLogo, ProviderName } from "@/components/provider-brand";
import { Button } from "@/components/ui/button";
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
import { type UiTextKey, useUiText } from "@/i18n/use-ui-text";
import { passwordInputConstraints } from "@/lib/password-policy";

export function SignInMethods({ close, result }: { close: () => void; result: string }) {
  const auth = useAuth();
  const t = useUiText();
  const id = useId();
  const account = auth.bootstrap?.account;
  const [methods, setMethods] = useState<SignInMethod[] | null>(null);
  const [selected, setSelected] = useState<SignInMethod | null>(null);
  const [password, setPassword] = useState("");
  const [showFactor, setShowFactor] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiTextKey | null>(
    result === "#connect-failed"
      ? "Connection failed. Check the verified email and try again."
      : null,
  );
  const [status, setStatus] = useState<UiTextKey | null>(
    result === "#connected" ? "Provider connected." : null,
  );
  const settingPassword = account?.hasPassword === false;
  useEffect(() => {
    let mounted = true;
    void requestJson("/api/auth/methods")
      .then((value) => {
        if (mounted) setMethods((value as { methods: SignInMethod[] }).methods);
      })
      .catch(() => {
        if (mounted) setError("An unexpected error occurred.");
      });
    return () => {
      mounted = false;
    };
  }, []);
  const select = (method: SignInMethod | null) => {
    setSelected(method);
    setPassword("");
    setStatus(null);
    setError(null);
  };
  const submit = async () => {
    if (!auth.csrfToken || busy || (!settingPassword && !selected)) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    const action = settingPassword ? "password" : selected?.connected ? "disconnect" : "connect";
    try {
      const value = await requestJson("/api/auth/methods", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Org-Tools-CSRF": auth.csrfToken },
        body: JSON.stringify({ action, id: selected?.id, password }),
      });
      setPassword("");
      if (action === "connect") {
        window.location.assign((value as { url: string }).url);
        return;
      }
      if (action === "password") await auth.refresh();
      else
        setMethods(
          (current) =>
            current?.flatMap((method) =>
              method.id !== selected?.id
                ? [method]
                : method.enabled
                  ? [{ ...method, connected: false }]
                  : [],
            ) ?? [],
        );
      select(null);
      setStatus(action === "password" ? "Password set." : "Provider disconnected.");
    } catch (problem) {
      setPassword("");
      setError(
        problem instanceof Error && problem.message === "invalid_password"
          ? "Choose a less common password of 8 to 128 characters."
          : problem instanceof Error && problem.message === "rate_limited"
            ? "Too many attempts. Try again later."
            : settingPassword
              ? "Sign in again and set your password within five minutes."
              : "Check your password and try again.",
      );
    } finally {
      setBusy(false);
    }
  };
  if (showFactor)
    return (
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) setShowFactor(false);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Two-step verification")}</DialogTitle>
            <DialogDescription>
              <bdi>{account?.email}</bdi>
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="overflow-y-auto">
            <FactorSettings />
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setShowFactor(false)}>
              {t("Back")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent>
        <form
          className="flex min-w-0 max-h-[90dvh] flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("Sign-in methods")}</DialogTitle>
            <DialogDescription className="break-all">
              <bdi>{account?.email}</bdi>
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="grid gap-4 overflow-y-auto border-y border-border">
            {status && (
              <p role="status" className="text-sm text-signal">
                {t(status)}
              </p>
            )}
            {selected ? (
              <div className="grid gap-3 text-sm">
                <div className="flex items-center gap-3">
                  <ProviderLogo preset={selected.preset} />
                  <strong className="break-all">{selected.name}</strong>
                  <span className="ms-auto text-muted-foreground">
                    <ProviderName preset={selected.preset} />
                  </span>
                </div>
                <p>
                  {selected.connected
                    ? t(
                        "Disconnect this provider and sign out other sessions? Your password will still work.",
                      )
                    : t(
                        "Confirm your password, then sign in to {provider} with the verified email shown above. Your role stays the same.",
                        { provider: selected.name },
                      )}
                </p>
              </div>
            ) : (
              <>
                <div className="grid divide-y divide-border rounded-lg border border-border px-3">
                  <div className="flex items-center gap-3 py-3 text-sm">
                    <HiOutlineKey className="mx-1 size-5 text-muted-foreground" />
                    <span className="font-medium">{t("Email and password")}</span>
                    <span className="ms-auto text-muted-foreground">
                      {t(settingPassword ? "Not set" : "Active")}
                    </span>
                  </div>
                  {methods?.map((method) => (
                    <div className="flex items-center gap-3 py-3 text-sm" key={method.id}>
                      <ProviderLogo preset={method.preset} />
                      <div className="grid min-w-0 flex-1">
                        <strong className="break-all font-medium">{method.name}</strong>
                        <span className="text-xs text-muted-foreground">
                          {!method.enabled ? (
                            t("Disabled")
                          ) : method.connected ? (
                            t("Connected")
                          ) : (
                            <ProviderName preset={method.preset} />
                          )}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant={method.connected ? "ghost" : "secondary"}
                        size="sm"
                        disabled={settingPassword || busy}
                        onClick={() => select(method)}
                      >
                        {!method.connected && <HiOutlineLink />}
                        {t(method.connected ? "Disconnect" : "Connect")}
                      </Button>
                    </div>
                  ))}
                </div>
                {auth.bootstrap?.access.isSuperAdmin && (
                  <Button type="button" variant="secondary" onClick={() => setShowFactor(true)}>
                    <HiOutlineKey />
                    {t("Two-step verification")}
                  </Button>
                )}
                {methods?.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    {t("No sign-in providers are available.")}
                  </p>
                )}
                {!methods && !error && <p role="status">{t("Loading")}</p>}
              </>
            )}
            {(selected || settingPassword) && (
              <div className="grid gap-2">
                {settingPassword && (
                  <p className="text-sm">
                    {t(
                      "Set a password within five minutes of signing in to connect more providers.",
                    )}{" "}
                    {t("Choose a password of 8 to 128 characters.")}
                  </p>
                )}
                <Label htmlFor={id}>
                  {t(settingPassword ? "New password" : "Current password")}
                </Label>
                <Input
                  type="password"
                  id={id}
                  {...passwordInputConstraints}
                  required
                  autoComplete={settingPassword ? "new-password" : "current-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
            )}
            {error && (
              <p className="text-sm text-destructive" role="alert">
                {t(error)}
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => (selected ? select(null) : close())}
            >
              {t(selected ? "Back" : "Close")}
            </Button>
            {(selected || settingPassword) && (
              <Button type="submit" disabled={busy}>
                {t(
                  settingPassword
                    ? "Set password"
                    : selected?.connected
                      ? "Disconnect"
                      : "Continue",
                )}
                {selected && !selected.connected && <HiOutlineArrowTopRightOnSquare />}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
