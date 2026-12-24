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
    event: "saved" | "checked" | "failed" | "blocked";
    count?: number;
    capability?: Capability;
  }>;
};
export const intervals = [0, 5, 15, 30, 60, 360, 1440];
export const simulation = (url: string) =>
  /^http:\/\/org-tools-onec:8181\/(zup|erp|accounting)\/odata\/standard\.odata$/u.test(url);
