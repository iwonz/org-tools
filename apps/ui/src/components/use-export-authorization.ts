"use client";

import type { OutputCommand } from "@org-tools/types";
import { authorizeOutput } from "@/client/runtime/state";
import { useAuth } from "@/components/auth-context";

export function useExportAuthorization() {
  const { csrfToken } = useAuth();
  return (type: OutputCommand["type"]) => authorizeOutput(csrfToken ?? "", type);
}
