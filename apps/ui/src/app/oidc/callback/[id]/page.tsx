"use client";

import { useEffect, useRef } from "react";
import { useUiText } from "@/i18n/use-ui-text";

export default function OidcCallback() {
  const started = useRef(false);
  const t = useUiText();
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const id = window.location.pathname.split("/").at(-1);
    const response = window.location.hash.slice(1);
    window.history.replaceState(null, "", window.location.pathname);
    let signedIn = false;
    void fetch("/api/auth/methods", { cache: "no-store" })
      .then(async (current) => {
        signedIn = current.ok;
        const csrf = signedIn ? (await current.json()).csrfToken : "";
        return fetch("/api/auth/oidc/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Org-Tools-CSRF": csrf },
          body: JSON.stringify({ id, response }),
        });
      })
      .then(async (result) => {
        if (!result.ok) throw new Error();
        const { pending, connected } = await result.json();
        window.location.replace(connected ? "/#connected" : pending ? "/#approval" : "/");
      })
      .catch(() => window.location.replace(signedIn ? "/#connect-failed" : "/#sign-in-failed"));
  }, []);
  return (
    <main className="flex min-h-dvh items-center justify-center" role="status">
      {t("Loading")}
    </main>
  );
}
