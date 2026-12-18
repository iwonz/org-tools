"use client";
import { useEffect, useState } from "react";
import { HiOutlineShieldCheck } from "react-icons/hi2";
import { requestJson } from "@/components/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type UiTextKey, useUiText } from "@/i18n/use-ui-text";

type Factor = { enrolled: boolean; required: boolean; pending: boolean };
type MethodState = { factor: Factor; csrfToken: string };
const labels = {
  start: "Set up authenticator",
  confirm: "Confirm authenticator",
  verify: "Sign in",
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
        ? "verify"
        : selected;
  const needsPassword = action !== "verify" && action !== "confirm";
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
      })) as Factor & { key?: string };
      if (challenge && next !== "start") {
        window.location.replace("/");
        return;
      }
      setState({
        ...state,
        factor: { pending: challenge, enrolled: result.enrolled, required: result.required },
      });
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
            <div className="grid gap-2">
              <p>
                {t(
                  "Enter this setup key in your authenticator app, then type its six-digit code within five minutes.",
                )}
              </p>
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
                  <Label htmlFor="factor-code">{t("Authenticator code")}</Label>
                  <Input
                    id="factor-code"
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={code}
                    required
                    onChange={(event) => setCode(event.target.value)}
                  />
                </div>
              )}
              <Button className="h-auto whitespace-normal" disabled={busy} type="submit">
                {t(labels[action])}
              </Button>
            </>
          ) : (
            (state.factor.required ? (["disable"] as const) : (["enable", "remove"] as const)).map(
              (item) => (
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
              ),
            )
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
