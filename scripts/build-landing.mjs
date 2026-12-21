import { copyFile, lstat, mkdir, readFile, writeFile } from "node:fs/promises";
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

const locales = ["en", "zh", "ru", "es", "fr", "ar"];
const sharedLabels = [
  "Theme",
  "Light",
  "Dark",
  "System",
  "Language",
  "English",
  "Chinese",
  "Russian",
  "Spanish",
  "French",
  "Arabic",
  "Employees",
  "Calendar",
  "Close",
  "Copy",
  "Copied",
  "Choose interface theme",
  "Choose interface language",
];

async function siteCatalogs() {
  const result = {};
  for (const locale of locales) {
    const { Landing, Ui } = JSON.parse(await readFile(`apps/ui/messages/${locale}.json`, "utf8"));
    const messages = { ...Landing };
    for (const key of sharedLabels) messages[key] = Ui[key];
    for (const key of Object.keys(result.en ?? messages)) {
      if (!messages[key]?.trim()) throw new Error(`Missing public message: ${locale}.${key}`);
    }
    result[locale] = messages;
  }
  // The JSON lives in an inert script element. Never let text terminate that element.
  return JSON.stringify(result).replaceAll("<", "\\u003c");
}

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
    "docs/landing/NotoSansArabic-LICENSE.txt",
    "docs/landing/NotoSansSC-LICENSE.txt",
    "docs/landing/noto-sans-arabic-arabic-400-normal.woff2",
    "docs/landing/noto-sans-arabic-arabic-700-normal.woff2",
    "docs/landing/noto-sans-cyrillic-400-normal.woff2",
    "docs/landing/noto-sans-cyrillic-600-normal.woff2",
    "docs/landing/noto-sans-cyrillic-700-normal.woff2",
    "docs/landing/noto-sans-sc-chinese-simplified-400-normal.woff2",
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
    if (path !== "docs/landing/index.html") await copyFile(path, join(destination, basename(path)));
  }
  // Reuse the standalone README diagram as a local symbol for both preview sizes.
  const chart = await readFile(join(destination, "overview.svg"), "utf8");
  const drawing = chart.match(/<defs>[\s\S]+(?=<\/svg>)/u)?.[0];
  if (!drawing || !html.includes("<!-- overview -->") || !html.includes('"__SITE_CATALOGS__"')) {
    throw new Error("Missing landing page template content");
  }
  const messages = await siteCatalogs();
  const page = html
    .replace("<!-- overview -->", () => drawing)
    .replace('"__SITE_CATALOGS__"', () => messages);
  await writeFile(join(destination, "index.html"), page);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await buildLanding(process.argv[2]);
}
