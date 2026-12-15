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
    void fetch("/api/auth/oidc/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, response }),
    })
      .then(async (result) => {
        if (!result.ok) throw new Error();
        const { pending } = await result.json();
        window.location.replace(pending ? "/#approval" : "/");
      })
      .catch(() => window.location.replace("/#sign-in-failed"));
  }, []);
  return (
    <main className="flex min-h-dvh items-center justify-center" role="status">
      {t("Loading")}
    </main>
  );
}
