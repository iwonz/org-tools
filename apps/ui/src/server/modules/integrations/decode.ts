import { intervals, profiles, type Settings, simulation } from "@/lib/modules/integrations";
import { boundedText, identifier } from "@/server/provider-settings";
import { exactRecord } from "@/server/request-security";

export function parseChange(value: unknown) {
  if (typeof value !== "object" || !value || !("type" in value)) throw new SyntaxError();
  if (value.type === "remove") {
    const v = exactRecord(value, ["id", "revision", "type"]);
    return { type: "remove" as const, id: identifier(v.id), revision: identifier(v.revision) };
  }
  const v = exactRecord(value, ["type", "id", "revision", "settings", "password"]);
  const data = exactRecord(v.settings, ["name", "url", "profile", "user", "minutes"]);
  if (
    v.type !== "save" ||
    (v.id === null) !== (v.revision === null) ||
    typeof data.minutes !== "number" ||
    !intervals.includes(data.minutes) ||
    !profiles.includes(data.profile as Settings["profile"])
  )
    throw new SyntaxError();
  const url = boundedText(data.url, 512).trim().replace(/\/$/u, "");
  const user = boundedText(data.user, 160, true).trim();
  const password = boundedText(v.password, 1024, true);
  const name = boundedText(data.name, 80).trim();
  if (simulation(url)) {
    if (process.env.NODE_ENV === "production" || user || password) throw new SyntaxError();
  } else {
    if (!URL.canParse(url)) throw new SyntaxError();
    const root = new URL(url);
    if (
      root.protocol !== "https:" ||
      root.search ||
      root.hash ||
      root.username ||
      root.password ||
      root.href !== url ||
      !root.pathname.endsWith("/odata/standard.odata") ||
      !user ||
      user.includes(":") ||
      (!v.id && !password)
    )
      throw new SyntaxError();
  }
  const settings: Settings = {
    name,
    user,
    url,
    minutes: data.minutes,
    profile: data.profile as Settings["profile"],
  };
  return {
    type: "save" as const,
    settings,
    password,
    id: v.id === null ? null : identifier(v.id),
    revision: v.revision === null ? null : identifier(v.revision),
  };
}
