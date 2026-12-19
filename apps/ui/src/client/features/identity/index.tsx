"use client";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { HiOutlineShieldCheck } from "react-icons/hi2";
import { requestJson } from "@/components/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type UiTextKey, useUiText } from "@/i18n/use-ui-text";

function setupUri(label: string, key: string) {
  const issuer = encodeURIComponent("Org Tools");
  const account = encodeURIComponent(label + "@" + window.location.hostname.replaceAll(":", "-"));
  return `otpauth://totp/${issuer}:${account}?secret=${key}&issuer=${issuer}&period=30&digits=6`;
}

type Factor = { hasCodes: boolean; enrolled: boolean; required: boolean; pending: boolean };
type MethodState = { factor: Factor; csrfToken: string };
const labels = {
  start: "Set up authenticator",
  confirm: "Confirm authenticator",
  verify: "Sign in",
  recover: "Sign in",
  generate: "Generate new recovery codes",
  enable: "Require codes for all Super Administrators",
  disable: "Stop requiring codes",
  remove: "Remove authenticator",
  cancel: "Cancel",
} as const;
type Action = keyof typeof labels;

export function FactorSettings({ challenge = false }: { challenge?: boolean }) {
  const t = useUiText();
  const [state, setState] = useState<MethodState | null>(null);
  const [selected, select] = useState<Action | null>(null);
  const [key, setKey] = useState("");
  const [label, setLabel] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiTextKey | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let mounted = true;
    void requestJson("/api/auth/methods")
      .then((value) => {
        if (!mounted) return;
        const current = value as MethodState;
        if (current.factor?.pending !== challenge) throw new Error();
        setState(current);
      })
      .catch(() => {
        if (mounted) setError("The server is unavailable.");
      });
    return () => {
      mounted = false;
    };
  }, [challenge]);
  const action = key
    ? "confirm"
    : !state?.factor.enrolled
      ? "start"
      : challenge
        ? selected === "recover"
          ? "recover"
          : "verify"
        : selected;
  const recovery = action === "recover";
  const needsPassword = !recovery && action !== "verify" && action !== "confirm";
  const send = async (next: Action) => {
    if (!state || busy) return;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const result = (await requestJson("/api/auth/methods", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Org-Tools-CSRF": state.csrfToken },
        body: JSON.stringify({
          action: `factor.${next}`,
          password: next === "cancel" ? "" : password,
          code: next === "cancel" ? "" : code,
        }),
      })) as Factor & { key?: string; label?: string; recoveryCodes?: string[] };
      if (result.recoveryCodes) setCodes(result.recoveryCodes);
      if (challenge && next !== "start" && !result.recoveryCodes) {
        window.location.replace("/");
        return;
      }
      setState({
        ...state,
        factor: {
          hasCodes: result.hasCodes,
          pending: challenge,
          enrolled: result.enrolled,
          required: result.required,
        },
      });
      setLabel(result.label ?? "");
      setKey(result.key ?? "");
      select(null);
      setSaved(next !== "start" && next !== "cancel");
    } catch (problem) {
      if (problem instanceof Error && problem.message === "unauthenticated") {
        window.location.replace("/");
        return;
      }
      setError(
        problem instanceof Error && problem.message === "rate_limited"
          ? "Too many attempts. Try again later."
          : next === "start"
            ? "Check your password and try again."
            : "Check your details and use a fresh code.",
      );
    } finally {
      setPassword("");
      setCode("");
      setBusy(false);
    }
  };
  if (codes.length)
    return (
      <section className="grid gap-4 text-sm" data-demo-id="recovery-list">
        <h2 className="font-semibold">{t("Recovery codes")}</h2>
        <p>
          {t("Save these codes somewhere safe. Each works once. You will not see this list again.")}
        </p>
        <pre
          dir="ltr"
          className="select-all overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs leading-6"
        >
          {codes.join("\n")}
        </pre>
        <Button
          type="button"
          onClick={() => {
            setCodes([]);
            if (challenge) window.location.replace("/");
          }}
        >
          {t("I saved my codes")}
        </Button>
      </section>
    );
  return (
    <form
      className="grid gap-4 text-sm"
      data-demo-id="factor-settings"
      onSubmit={(event) => {
        event.preventDefault();
        if (action) void send(action);
      }}
    >
      {!state && !error && <p role="status">{t("Loading")}</p>}
      {state && (
        <>
          <p className="text-muted-foreground">
            {t(
              state.factor.required
                ? "Codes are required for all Super Administrators."
                : "Codes are not required. Setting up the app will not change this.",
            )}
          </p>
          {state.factor.enrolled && !challenge && (
            <>
              <p className="flex items-center gap-2 font-medium">
                <HiOutlineShieldCheck aria-hidden="true" className="size-5 text-signal" />
                {t("Authenticator connected")}
              </p>
              <p>
                {t(
                  "Use a new code each time. Changing the requirement signs other Super Administrators out.",
                )}
              </p>
            </>
          )}
          {key && (
            <div className="grid gap-3">
              <p>
                {t(
                  "Scan the QR code or enter the key manually. Confirm the six-digit code within five minutes.",
                )}
              </p>
              <QRCodeSVG
                value={setupUri(label, key)}
                role="img"
                title={t("Set up authenticator")}
                size={200}
                marginSize={4}
                level="M"
                className="mx-auto max-w-full rounded-lg"
              />

              <code
                className="select-all break-all rounded-md bg-muted px-3 py-2 text-center font-mono"
                dir="ltr"
              >
                {key}
              </code>
            </div>
          )}
          {action ? (
            <>
              {action === "generate" && state.factor.hasCodes && (
                <p>{t("All previous recovery codes will stop working.")}</p>
              )}
              {needsPassword && (
                <div className="grid gap-2">
                  <Label htmlFor="factor-password">{t("Current password")}</Label>
                  <Input
                    id="factor-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    required
                    maxLength={256}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </div>
              )}
              {action !== "start" && (
                <div className="grid gap-2">
                  <Label htmlFor="factor-code">
                    {t(recovery ? "Recovery code" : "Authenticator code")}
                  </Label>
                  <Input
                    id="factor-code"
                    dir="ltr"
                    type={recovery ? "password" : "text"}
                    inputMode={recovery ? "text" : "numeric"}
                    autoComplete="one-time-code"
                    pattern={recovery ? undefined : "[0-9]{6}"}
                    maxLength={recovery ? 64 : 6}
                    value={code}
                    required
                    onChange={(event) => setCode(event.target.value)}
                  />
                </div>
              )}
              <Button className="h-auto whitespace-normal" disabled={busy} type="submit">
                {t(labels[action])}
              </Button>
              {challenge && state.factor.hasCodes && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setCode("");
                    setError(null);
                    select(recovery ? null : "recover");
                  }}
                >
                  {t(recovery ? "Use the authenticator app" : "Use a recovery code")}
                </Button>
              )}
            </>
          ) : (
            (state.factor.required
              ? (["disable", "generate"] as const)
              : (["enable", "generate", "remove"] as const)
            ).map((item) => (
              <Button
                type="button"
                className="h-auto whitespace-normal"
                variant="secondary"
                key={item}
                onClick={() => {
                  select(item);
                  setSaved(false);
                }}
              >
                {t(labels[item])}
              </Button>
            ))
          )}
          {(challenge || key || selected) && (
            <Button
              type="button"
              disabled={busy}
              variant="ghost"
              onClick={() => void send("cancel")}
            >
              {t("Cancel")}
            </Button>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {t(error)}
        </p>
      )}
      {!state && error && (
        <Button type="button" onClick={() => window.location.reload()}>
          {t("Retry")}
        </Button>
      )}
      {saved && (
        <p role="status" className="text-signal">
          {t("Saved")}
        </p>
      )}
    </form>
  );
}

export function FactorChallenge() {
  const t = useUiText();
  return (
    <main className="auth-workspace flex h-dvh flex-col items-center overflow-y-auto bg-shell p-4 text-foreground">
      <section className="my-auto grid w-full max-w-md gap-5 rounded-3xl border bg-card p-6 sm:p-8">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <HiOutlineShieldCheck aria-hidden="true" className="size-7 text-signal" />
          {t("Two-step verification")}
        </h1>
        <FactorSettings challenge />
      </section>
    </main>
  );
}
