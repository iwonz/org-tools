"use client";

import type { AppLocale } from "@org-tools/types";
import { createContext, useContext } from "react";

export type StateRuntimeMode = "server";

export type StateRuntimeContextValue = {
  error: "corrupt_stored_state" | "database_unavailable" | "invalid_state" | null;
  mode: StateRuntimeMode;
  pending: boolean;
  retry: () => void;
  changeLocale: (locale: AppLocale) => Promise<boolean>;
};

export const StateRuntimeContext = createContext<StateRuntimeContextValue | null>(null);

export const useStateRuntime = () => {
  const value = useContext(StateRuntimeContext);
  if (!value) throw new Error("StateRuntimeController is missing.");
  return value;
};
