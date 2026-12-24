import type { CustomEmployeeFieldDefinition, EmployeeImportCommand } from "@org-tools/types";
import type { UiMessageDescriptor } from "@/i18n/messages";
export const profiles = ["auto", "zup", "erp", "accounting"] as const;
export type Settings = {
  name: string;
  url: string;
  user: string;
  profile: (typeof profiles)[number];
  minutes: number;
};
export type Capability = "unsupported" | "directory" | "history";
export type Source = {
  id: string;
  revision: string;
  settings: Settings;
  enabled: boolean;
  history: Array<{
    at: string;
    event: "saved" | "checked" | "failed" | "blocked" | "synced" | "paused" | "error";
    teamCount?: number;
    held?: boolean;
    dismissals?: number;
    skipped?: number;
    count?: number;
    capability?: Capability;
  }>;
};
export const intervals = [0, 5, 15, 30, 60, 360, 1440];
export const simulation = (url: string) =>
  /^http:\/\/org-tools-onec:8181\/(zup|erp|accounting)\/odata\/standard\.odata$/u.test(url);
export const events = ["hire", "transfer", "termination", "return"] as const;
export type Transition = (typeof events)[number];
export const policies = ["auto", "review", "ignore"] as const;
export type Actions = Record<Transition, (typeof policies)[number]>;
export type Plan = {
  syncTeams: boolean;
  actions: Actions;
  mapping: [string, string][];
  rules: EmployeeImportCommand["rules"];
  capability: Capability;
};
export type Setup = {
  keys: string[];
  sample: Record<string, string>;
  definitions: CustomEmployeeFieldDefinition[];
  plan: Plan;
  structure: boolean;
};
export type ReviewRow = {
  key: string;
  name: string;
  status: "create" | "update" | "linked" | "skipped";
  transition?: Transition;
  issue?: UiMessageDescriptor;
  changes?: { field: string; before: unknown; after: unknown }[];
};
export type TeamChange = {
  id: string;
  name: string;
  parent: string;
  leader: string;
  oldName: string;
  oldParent: string;
  oldLeader: string;
  added: string[];
  removed: string[];
  override: boolean;
};
export type Review = {
  teams: TeamChange[];
  held: boolean;
  dismissals: number;
  digest: string;
  rows: ReviewRow[];
  created: number;
  updated: number;
  skipped: number;
};
