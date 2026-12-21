import { copyFile, lstat, mkdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const screenshots = [
  "demo-editor.png",
  "demo-employees.png",
  "feature-editor-view-create-copy.png",
  "demo-calendar.png",
  "feature-access-policies.png",
  "demo-download.png",
];

// Materialize a new artifact. A directory copy could include drafts or server files.
export async function buildLanding(destination) {
  const html = await readFile("docs/landing/index.html", "utf8");
  const catalog = JSON.parse(await readFile("docs/screenshot-demo.json", "utf8"));
  const sources = [
    "docs/landing/index.html",
    "docs/landing/style.css",
    "docs/landing/tour.js",
    "docs/landing/overview.svg",
    "docs/landing/NotoSans-LICENSE.txt",
    "docs/landing/noto-sans-latin-400-normal.woff2",
    "docs/landing/noto-sans-latin-600-normal.woff2",
    "docs/landing/noto-sans-latin-700-normal.woff2",
    "apps/ui/public/favicon.svg",
  ];
  for (const name of screenshots) {
    if (!catalog.some((entry) => entry.file === name) || !html.includes(`href="${name}"`)) {
      throw new Error(`Unlisted product screenshot: ${name}`);
    }
    sources.push(join("docs/screenshots", name));
  }
  const files = new Set(sources.map((path) => basename(path)));
  for (const [, url] of html.matchAll(/(?:href|src)="([^"]+)"/gu)) {
    if (url.startsWith("#") || url === "./" || url.startsWith("https://")) continue;
    if (!files.has(url)) throw new Error(`Unexpected landing page asset: ${url}`);
  }
  await mkdir(destination);
  for (const path of sources) {
    if (!(await lstat(path)).isFile()) throw new Error(`Expected a regular file: ${path}`);
    await copyFile(path, join(destination, basename(path)));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await buildLanding(process.argv[2]);
}
