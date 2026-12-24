import { readFileSync } from "node:fs";

export async function probe(input, request = fetch) {
  const { url, user, password } = input;
  const source = new URL(url);
  if (
    source.protocol !== "https:" ||
    source.username ||
    source.password ||
    source.search ||
    source.hash ||
    !user ||
    !password ||
    user.includes(":")
  )
    throw new Error();
  source.pathname = `${source.pathname.replace(/\/$/, "")}/$metadata`;
  const response = await request(source, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}` },
  });
  if (!response.ok) throw new Error();
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 16 * 1024 * 1024) throw new Error();
    chunks.push(chunk);
  }
  const xml = Buffer.concat(chunks).toString();
  if (!/<(?:\w+:)?Edmx\b/.test(xml) || !/<\/(?:\w+:)?Edmx>\s*$/.test(xml)) throw new Error();
  const sets = [...xml.matchAll(/<(?:\w+:)?EntitySet\s+[^>]*?\bName="([^"]+)"/g)].map((m) => m[1]);
  if (!sets.length) throw new Error();
  return {
    entities: sets.length,
    catalogs: sets.filter((s) => s.startsWith("Catalog_")).length,
    registers: sets.filter((s) => s.startsWith("InformationRegister_")).length,
  };
}
if (import.meta.main) {
  try {
    console.log(await probe(JSON.parse(readFileSync(0, "utf8"))));
  } catch {
    console.error("Metadata unavailable. Check HTTPS, access and publication settings.");
    process.exitCode = 1;
  }
}
