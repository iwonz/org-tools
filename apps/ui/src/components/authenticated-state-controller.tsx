"use client";

import type { AppLocale } from "@org-tools/types";
import { observer } from "mobx-react-lite";
import { useTheme } from "next-themes";
import type { ReactNode } from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { StateSession } from "@/client/runtime/state";
import { useAuth } from "@/components/auth-context";
import { useAppLocale } from "@/components/locale-provider";
import { StateRuntimeContext } from "@/components/state-runtime-context";
import { useOrgStore } from "@/stores/org-store-context";

export const AuthenticatedStateController = observer(function AuthenticatedStateController({
  children,
}: {
  children: ReactNode;
}) {
  const { bootstrap, refresh, updateBootstrap } = useAuth();
  const store = useOrgStore();
  const { setLocale } = useAppLocale();
  const { setTheme } = useTheme();
  const [initialized, setInitialized] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<"database_unavailable" | null>(null);
  const session = useRef<StateSession | null>(null);
  const accountId = bootstrap?.account.id;
  const latest = useRef(bootstrap);
  latest.current = bootstrap;
  const presentation = useRef({ setLocale, setTheme });
  presentation.current = { setLocale, setTheme };

  useLayoutEffect(() => {
    const initial = latest.current;
    if (!initial || initial.account.id !== accountId) return;
    const runtime = new StateSession(
      store,
      {
        publish: updateBootstrap,
        expired: () => void refresh().catch(() => undefined),
        error: setError,
        pending: setPending,
        present: (ui) => {
          presentation.current.setLocale(ui.locale);
          presentation.current.setTheme(ui.theme);
        },
      },
      initial,
    );
    session.current = runtime;
    runtime.connect();
    setPending(false);
    setInitialized(true);
    return () => {
      session.current = null;
      runtime.dispose();
    };
  }, [accountId, store, refresh, updateBootstrap]);

  useLayoutEffect(() => {
    if (bootstrap) session.current?.receive(bootstrap);
  }, [bootstrap]);

  useEffect(() => {
    if (!pending) return;
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [pending]);

  const context = useMemo(
    () => ({
      error,
      mode: "server" as const,
      pending,
      retry: () => session.current?.refresh(),
      changeLocale: (locale: AppLocale) =>
        session.current?.changeLocale(locale) ?? Promise.resolve(false),
    }),
    [error, pending],
  );
  if (!initialized) {
    return <main aria-busy="true" className="h-dvh w-dvw bg-shell" />;
  }
  return <StateRuntimeContext.Provider value={context}>{children}</StateRuntimeContext.Provider>;
});
