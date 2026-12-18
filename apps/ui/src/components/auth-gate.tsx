"use client";

import { type FormEvent, useEffect, useState } from "react";
import { HiOutlineArrowPath } from "react-icons/hi2";
import { FactorChallenge } from "@/client/features/identity";
import { requestJson, useAuth } from "@/components/auth-context";
import { ProviderLogo } from "@/components/provider-brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WorkspaceMark } from "@/components/workspace-mark";
import { type UiTextKey, useUiText } from "@/i18n/use-ui-text";
import { passwordInputConstraints } from "@/lib/password-policy";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const t = useUiText();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [pending, setPending] = useState(false);

  const [signup, setSignup] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [notice, setNotice] = useState<UiTextKey | null>(null);
  const [failure, setFailure] = useState<UiTextKey | null>(null);
  const registering = auth.mode === "login" && auth.options.manual && signup;
  useEffect(() => {
    if (window.location.hash === "#approval")
      setNotice("Registration awaits approval. Sign in again after approval.");
    else if (window.location.hash === "#sign-in-failed")
      setFailure("Provider sign-in failed. Try again or contact your administrator.");
    else return;
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const resetForm = () => {
    setPassword("");
    setFirstName("");
    setLastName("");
    setSetupToken("");
  };
  const post = async (url: string, input: object) =>
    requestJson(url, {
      body: JSON.stringify(input),
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
  const start = (id: string) => {
    setPending(true);
    setFailure(null);
    setNotice(null);
    resetForm();
    void post("/api/auth/oidc/start", { id })
      .then((value) => window.location.assign((value as { url: string }).url))
      .catch(() => {
        setFailure("Provider sign-in failed. Try again or contact your administrator.");
        setPending(false);
      });
  };
  if (auth.mode === "factor") return <FactorChallenge />;
  if (auth.mode === "loading") {
    return (
      <main
        aria-busy="true"
        className="flex h-dvh items-center justify-center bg-shell"
        data-demo-id="state-loading"
      >
        <span aria-label={t("Loading")} role="status">
          <HiOutlineArrowPath
            aria-hidden="true"
            className="size-8 animate-spin text-signal motion-reduce:animate-none"
            data-demo-id="state-loading-indicator"
          />
        </span>
      </main>
    );
  }
  if (
    auth.mode === "authenticated" &&
    auth.bootstrap &&
    !auth.bootstrap.account.mustChangePassword
  ) {
    return children;
  }

  if (auth.mode === "authenticated" && auth.bootstrap?.account.mustChangePassword) {
    const reused = password.length > 0 && password === nextPassword;
    const change = (event: FormEvent) => {
      event.preventDefault();
      if (reused) return;
      setPending(true);
      void auth.changePassword(password, nextPassword).finally(() => setPending(false));
    };
    return (
      <main className="auth-workspace flex h-dvh flex-col items-center overflow-y-auto bg-shell p-4 text-foreground">
        <form
          className="my-auto w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-[0_16px_64px_-24px_rgb(var(--shadow-ink)/0.22)] sm:p-8"
          data-demo-id="forced-password-form"
          onSubmit={change}
        >
          <div className="mb-6 flex items-center gap-2.5 text-lg font-bold tracking-tight">
            <WorkspaceMark className="size-9" />
            {t("Org Tools")}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("Change temporary password")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("Choose a new password before continuing.")}
          </p>
          <div className="mt-6 grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="temporary-password">{t("Temporary password")}</Label>
              <Input
                autoComplete="current-password"
                id="temporary-password"
                {...passwordInputConstraints}
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-password">{t("New password")}</Label>
              <Input
                autoComplete="new-password"
                id="new-password"
                {...passwordInputConstraints}
                onChange={(event) => setNextPassword(event.target.value)}
                required
                type="password"
                value={nextPassword}
              />
            </div>
          </div>
          {(reused || auth.error) && (
            <p className="mt-4 text-sm font-medium text-destructive" role="alert">
              {reused
                ? t("Choose a password different from the temporary password.")
                : t(
                    auth.error === "invalid_password"
                      ? "Choose a less common password of 8 to 128 characters."
                      : "The current password is incorrect.",
                  )}
            </p>
          )}
          <Button className="mt-6 w-full" disabled={pending || reused} type="submit">
            {t("Change password")}
          </Button>
        </form>
      </main>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setNotice(null);
    setFailure(null);
    if (registering) {
      void post("/api/auth/register", { email, password, firstName, lastName })
        .then(() => {
          resetForm();
          setSignup(false);
          setNotice(
            auth.options.approval
              ? "Registration awaits approval. Sign in again after approval."
              : "Try signing in. Contact your administrator if you need access.",
          );
        })
        .catch((error) =>
          setFailure(
            error.message === "invalid_password"
              ? "Choose a less common password of 8 to 128 characters."
              : error.message === "rate_limited"
                ? "Too many attempts. Try again later."
                : "Registration failed. Check your details and try again.",
          ),
        )
        .finally(() => setPending(false));
      return;
    }
    const operation =
      auth.mode === "setup"
        ? auth.setup({ email, password, setupToken })
        : auth.login({ email, password });
    void operation.then(resetForm, () => undefined).finally(() => setPending(false));
  };

  return (
    <main className="auth-workspace flex h-dvh flex-col items-center overflow-y-auto bg-shell p-4 text-foreground">
      <form
        className="my-auto w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-[0_16px_64px_-24px_rgb(var(--shadow-ink)/0.22)] sm:p-8"
        data-demo-id={
          auth.mode === "setup" ? "setup-form" : registering ? "register-form" : "login-form"
        }
        onSubmit={submit}
      >
        <div className="flex flex-col items-center text-center" data-demo-id="auth-heading">
          <div className="mb-6 flex items-center gap-2.5 text-lg font-bold tracking-tight">
            <WorkspaceMark className="size-9" />
            {t("Org Tools")}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t(auth.mode === "setup" ? "Set up Org Tools" : registering ? "Register" : "Sign in")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t(
              auth.mode === "setup"
                ? "Create the first Super Administrator account."
                : registering
                  ? "Choose a password of 8 to 128 characters."
                  : "Use your organization account to continue.",
            )}
          </p>
        </div>
        <div className="mt-6 grid gap-4">
          {auth.mode === "setup" && (
            <div className="grid gap-2">
              <Label htmlFor="setup-token">{t("Setup token")}</Label>
              <Input
                autoComplete="off"
                id="setup-token"
                onChange={(event) => setSetupToken(event.target.value)}
                required
                type="password"
                value={setupToken}
              />
            </div>
          )}
          {registering && (
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="signup-first">{t("First name")}</Label>
                <Input
                  autoComplete="given-name"
                  id="signup-first"
                  maxLength={120}
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="signup-last">{t("Last name")}</Label>
                <Input
                  autoComplete="family-name"
                  id="signup-last"
                  maxLength={120}
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                />
              </div>
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="account-email">{t("Email")}</Label>
            <Input
              autoComplete="username"
              id="account-email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="account-password">{t("Password")}</Label>
            <Input
              autoComplete={
                auth.mode === "setup" || registering ? "new-password" : "current-password"
              }
              id="account-password"
              {...passwordInputConstraints}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </div>
        </div>
        {notice && (
          <p role="status" className="mt-4 text-sm">
            {t(notice)}
          </p>
        )}
        {failure && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {t(failure)}
          </p>
        )}
        {!registering && !notice && !failure && auth.error && (
          <p className="mt-4 text-sm font-medium text-destructive" role="alert">
            {t(
              auth.error === "invalid_password"
                ? "Choose a less common password of 8 to 128 characters."
                : auth.error === "invalid_credentials"
                  ? "The email or password is incorrect."
                  : auth.error === "rate_limited"
                    ? "Too many attempts. Try again later."
                    : auth.error === "invalid_setup_token"
                      ? "The setup token is incorrect."
                      : "The server is unavailable.",
            )}
          </p>
        )}
        <Button className="mt-6 w-full" disabled={pending} type="submit">
          {t(
            auth.mode === "setup"
              ? "Create Super Administrator"
              : registering
                ? "Register"
                : "Sign in",
          )}
        </Button>
        {auth.mode === "login" && auth.options.manual && (
          <Button
            className="mt-2 w-full"
            variant="ghost"
            type="button"
            disabled={pending}
            onClick={() => {
              setSignup(!signup);
              resetForm();
              setNotice(null);
              setFailure(null);
            }}
          >
            {t(registering ? "Back to sign in" : "Register")}
          </Button>
        )}
        {auth.mode === "login" && !registering && auth.options.providers.length > 0 && (
          <div className="mt-4 grid gap-2 border-t border-border pt-4">
            {auth.options.providers.map((provider) => (
              <Button
                key={provider.id}
                className="w-full min-w-0"
                variant="outline"
                type="button"
                disabled={pending}
                onClick={() => start(provider.id)}
              >
                <ProviderLogo preset={provider.preset} />
                <span className="truncate">
                  {t("Continue with {provider}", { provider: provider.name })}
                </span>
              </Button>
            ))}
          </div>
        )}
      </form>
    </main>
  );
}
