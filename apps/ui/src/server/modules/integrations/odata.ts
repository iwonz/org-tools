import { type Source, simulation } from "@/lib/modules/integrations";
import { loadRuntimeConfig } from "@/server/runtime-config";
import { hrPurpose, unseal } from "../../../../scripts/credential-seal.mjs";

export type PrivateSource = Source & { credential: string | null };
export type Schema = Map<string, Set<string>>;
export type RecordRow = Record<string, unknown>;

const identifier = /^[\p{L}_][\p{L}\d_]{0,255}$/u;
function valid(name: string) {
  if (!identifier.test(name)) throw new SyntaxError();
  return name;
}
function attribute(tag: string, key: string) {
  const value = new RegExp(`\\b${key}\\s*=\\s*["']([^"']+)["']`, "u").exec(tag)?.[1];
  if (!value) throw new SyntaxError();
  return value;
}
export function schemaFrom(xml: string): Schema {
  if (
    !/<(?:\w+:)?Edmx\b/u.test(xml) ||
    !/<\/(?:\w+:)?Edmx>\s*$/u.test(xml) ||
    xml.includes("<!DOCTYPE")
  )
    throw new SyntaxError();
  const types = new Map<string, Set<string>>();
  for (const match of xml.matchAll(
    /<(?:\w+:)?EntityType\s+([^>]+)>([\s\S]*?)<\/(?:\w+:)?EntityType>/gu,
  )) {
    const fields = new Set<string>();
    for (const prop of (match[2] ?? "").matchAll(/<(?:\w+:)?Property\s+([^>]+)>/gu))
      fields.add(attribute(prop[1] ?? "", "Name"));
    types.set(attribute(match[1] ?? "", "Name"), fields);
  }
  const result: Schema = new Map();
  for (const entry of xml.matchAll(/<(?:\w+:)?EntitySet\s+([^>]+)>/gu)) {
    const tag = entry[1] ?? "";
    const type = attribute(tag, "EntityType").split(".").at(-1) ?? "";
    const fields = types.get(type);
    if (fields?.size) result.set(attribute(tag, "Name"), fields);
  }
  if (!result.size) throw new SyntaxError();
  return result;
}

export function allowedRoot(url: string) {
  if (simulation(url)) return process.env.NODE_ENV !== "production";
  const root = new URL(url);
  return (
    root.protocol === "https:" &&
    !root.username &&
    !root.password &&
    !root.hash &&
    !root.search &&
    root.href === url &&
    root.pathname.endsWith("/odata/standard.odata") &&
    (process.env.ORG_TOOLS_1C_ROOTS ?? "")
      .split(",")
      .map((s) => s.trim().replace(/\/$/u, ""))
      .includes(url)
  );
}

export function clientFor(source: PrivateSource) {
  const { settings, credential, id } = source;
  if (!allowedRoot(settings.url)) throw new SyntaxError();
  if (simulation(settings.url)) {
    if (credential || settings.user) throw new SyntaxError();
    return new Reader(settings.url);
  }
  if (!credential) throw new SyntaxError();
  const password = unseal(loadRuntimeConfig().sealingKey, id, hrPurpose(settings), credential);
  return new Reader(
    settings.url,
    `Basic ${Buffer.from(`${settings.user}:${password}`).toString("base64")}`,
  );
}

// Accept only API-generated paths. A provider cannot choose the destination of subsequent pages.
export class Reader {
  private remaining = 64 * 1024 * 1024;
  private deadline = AbortSignal.timeout(120000);
  constructor(
    private readonly root: string,
    private readonly authorization = "",
    private readonly request: typeof fetch = fetch,
  ) {}
  private async read(path: string, limit = 4 * 1024 * 1024) {
    const res = await this.request(`${this.root}/${path}`, {
      method: "GET",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([this.deadline, AbortSignal.timeout(20000)]),
      headers: this.authorization ? { Authorization: this.authorization } : {},
    });
    if (res.status !== 200 || !res.body) {
      await res.body?.cancel();
      throw new SyntaxError();
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let body = "";
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) return body + decoder.decode();
        limit -= value.length;
        this.remaining -= value.length;
        if (limit < 0 || this.remaining < 0) throw new SyntaxError();
        body += decoder.decode(value, { stream: true });
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
  }
  async metadata() {
    return schemaFrom(await this.read("$metadata", 16 * 1024 * 1024));
  }
  async rows(entity: string, fields: string[], maximum = 20000) {
    valid(entity);
    if (!fields.length || fields.length > 50) throw new SyntaxError();
    const path = encodeURIComponent(entity);
    const select = fields.map(valid).join(",");
    const count = async () => {
      const raw = (await this.read(`${path}/$count`, 64)).trim();
      if (!/^\d+$/u.test(raw) || Number(raw) > maximum) throw new SyntaxError();
      return Number(raw);
    };
    const expected = await count();
    const rows: RecordRow[] = [];
    for (let page = 0; rows.length < expected; page++) {
      if (page >= 200) throw new SyntaxError();
      const query = new URLSearchParams({
        $format: "json",
        $select: select,
        $skip: String(rows.length),
        $top: "500",
      });
      const result = JSON.parse(await this.read(`${path}?${query}`));
      if (
        !Array.isArray(result?.value) ||
        !result.value.length ||
        result.value.length > 500 ||
        result.value.length + rows.length > expected
      )
        throw new SyntaxError();
      for (const row of result.value) {
        if (
          !row ||
          typeof row !== "object" ||
          Array.isArray(row) ||
          fields.some((f) => !Object.hasOwn(row, f))
        )
          throw new SyntaxError();
        rows.push(row);
      }
    }
    if ((await count()) !== expected) throw new SyntaxError();
    return rows;
  }
}
