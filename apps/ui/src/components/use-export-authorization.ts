"use client";

import { useAuth } from "@/components/auth-context";

export function useExportAuthorization() {
  const { csrfToken } = useAuth();
  return async (type: "download.request" | "image.request") => {
    if (!csrfToken) throw new Error("Session required");
    const response = await fetch("/api/commands", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Org-Tools-CSRF": csrfToken },
      body: JSON.stringify({ type }),
    });
    if (!response.ok) throw new Error("Export unavailable");
  };
}
