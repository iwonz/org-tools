import { access, mkdtemp, readdir, readFile, rm } from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildLanding } from "./build-landing.mjs";

const obsoletePathPattern =
  /apps\/pages|apps\/ui\/out|pages-out|playwright\.pages|next\s+export|output\s*:\s*["']export["']/u;
const pagesWorkflowPattern =
  /actions\/(?:configure|deploy|upload)-pages|pages:\s*write|environment:\s*github-pages/iu;

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

describe("server-only application and static product site", () => {
  it("keeps the authenticated application out of static exports", async () => {
    expect(await exists("apps/pages")).toBe(false);
    expect(await exists("apps/ui/out")).toBe(false);
    expect(await exists("pages-out")).toBe(false);
    expect(await exists("packages/screenshots/playwright.pages.config.ts")).toBe(false);

    const configuration = (
      await Promise.all(
        [
          ".dockerignore",
          ".gitignore",
          "Dockerfile",
          "apps/ui/next.config.ts",
          "apps/ui/package.json",
          "biome.json",
          "compose.dev.yaml",
          "compose.yaml",
          "package.json",
          "packages/screenshots/tsconfig.json",
          "pnpm-workspace.yaml",
        ].map((path) => readFile(path, "utf8")),
      )
    ).join("\n");

    expect(configuration).not.toMatch(obsoletePathPattern);
  });

  it("limits Pages deployment to the static product workflow on main", async () => {
    const directory = ".github/workflows";
    for (const file of await readdir(directory)) {
      if (!/\.ya?ml$/u.test(file)) continue;
      const workflow = await readFile(join(directory, file), "utf8");
      if (file !== "pages.yml") expect(workflow).not.toMatch(pagesWorkflowPattern);
    }
    const site = await readFile(join(directory, "pages.yml"), "utf8");
    expect(site).toContain("github.ref == 'refs/heads/main'");
    expect(site).not.toContain("pull_request");
    expect(site).toContain("apps/ui/messages/*.json");
    expect(site).toContain('node scripts/build-landing.mjs "$RUNNER_TEMP/site"');
    expect(site).toMatch(/path: \$\{\{ runner\.temp \}\}\/site/u);
    const [build, deploy] = site.split("\n  deploy:");
    expect(build).not.toContain("pages: write");
    expect(deploy).toContain("pages: write");
    expect(deploy).toContain("actions/deploy-pages@");
  });

  it("matches both product palettes and bundled UI typeface", async () => {
    const product = await readFile("apps/ui/src/app/globals.css", "utf8");
    const landing = await readFile("docs/landing/style.css", "utf8");
    for (const mode of [":root", ".dark"]) {
      const theme = product.split(`${mode} {`)[1].split("}")[0];
      const siteTheme = landing.split(`${mode} {`)[1].split("}")[0];
      for (const token of [
        "shell",
        "canvas",
        "background",
        "foreground",
        "primary",
        "primary-foreground",
        "secondary",
        "muted-foreground",
        "accent",
        "accent-foreground",
        "border",
        "input",
      ]) {
        const declaration = theme.match(new RegExp(`--${token}: [^;]+;`, "u"))?.[0];
        expect(declaration, token).toBeDefined();
        expect(siteTheme).toContain(declaration);
      }
    }
    const font = "apps/ui/node_modules/@fontsource/noto-sans";
    for (const [suffix, license, ranges] of [
      [
        "",
        "NotoSans",
        ["latin-400", "latin-600", "latin-700", "cyrillic-400", "cyrillic-600", "cyrillic-700"],
      ],
      ["-arabic", "NotoSansArabic", ["arabic-400", "arabic-700"]],
      ["-sc", "NotoSansSC", ["chinese-simplified-400"]],
    ]) {
      for (const range of ranges) {
        const name = `noto-sans${suffix}-${range}-normal.woff2`;
        const original = await readFile(join(font + suffix, "files", name));
        expect((await readFile(join("docs/landing", name))).equals(original), name).toBe(true);
        expect(landing).toContain(`url("${name}")`);
      }
      expect(await readFile(`docs/landing/${license}-LICENSE.txt`, "utf8")).toBe(
        await readFile(join(font + suffix, "LICENSE"), "utf8"),
      );
    }
  });

  it("builds only local product assets and reviewed gallery PNGs in a fresh directory", async () => {
    const temp = await mkdtemp(join(tmpdir(), "org-tools-landing-"));
    try {
      const site = join(temp, "site");
      await buildLanding(site);
      const html = await readFile(join(site, "index.html"), "utf8");
      const shots = Array.from(html.matchAll(/href="([a-z-]+\.png)"/gu), (m) => m[1]);
      expect(shots).toHaveLength(6);
      expect((await readdir(site)).sort()).toEqual(
        [
          "index.html",
          "style.css",
          "tour.js",
          "overview.svg",
          "favicon.svg",
          "NotoSans-LICENSE.txt",
          ...[400, 600, 700].map((weight) => `noto-sans-latin-${weight}-normal.woff2`),
          "NotoSansArabic-LICENSE.txt",
          "NotoSansSC-LICENSE.txt",
          "noto-sans-arabic-arabic-400-normal.woff2",
          "noto-sans-arabic-arabic-700-normal.woff2",
          "noto-sans-cyrillic-400-normal.woff2",
          "noto-sans-cyrillic-600-normal.woff2",
          "noto-sans-cyrillic-700-normal.woff2",
          "noto-sans-sc-chinese-simplified-400-normal.woff2",
          ...shots,
        ].sort(),
      );
      for (const shot of shots) {
        const original = await readFile(join("docs/screenshots", shot));
        expect((await readFile(join(site, shot))).equals(original), shot).toBe(true);
      }
      const translated = JSON.parse(html.match(/id="catalogs">([^<]+)<\/script>/u)[1]);
      const publicKeys = Array.from(
        html.matchAll(/data-(?:text|label|title|alt)="([^"]+)"/gu),
        (m) => m[1],
      );
      expect(Object.keys(translated).sort()).toEqual(["ar", "en", "es", "fr", "ru", "zh"]);
      for (const [locale, labels] of Object.entries(translated)) {
        const { Landing, Ui } = JSON.parse(
          await readFile(`apps/ui/messages/${locale}.json`, "utf8"),
        );
        const shared = [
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
        expect(labels).toEqual({
          ...Landing,
          ...Object.fromEntries(shared.map((key) => [key, Ui[key]])),
        });
        for (const name of publicKeys) expect(labels[name], `${locale}.${name}`).toBeTruthy();
      }
      expect(html.match(/<header>[\s\S]+?<\/header>/u)[0]).not.toMatch(
        /LICENSE|releases|quick-start|data-install/u,
      );
      expect(html.match(/<section class="intro"[\s\S]+?<\/section>/u)[0]).not.toMatch(
        /<button|<a |Take a tour|Get started/u,
      );
      const ids = Array.from(html.matchAll(/\bid="([^"]+)"/gu), (m) => m[1]);
      expect(new Set(ids).size).toBe(ids.length);
      expect(html).toContain("default-src 'none'");
      expect(html).not.toMatch(/src="(?:https?:|\/)|<base |<iframe/iu);
      const readme = await readFile("README.md", "utf8");
      expect(readme).toContain("https://iwonz.github.io/org-tools/");
      expect(readme).toContain(html.match(/<pre[^>]*><code>([^<]+)<\/code>/u)?.[1]);
      await expect(buildLanding(site)).rejects.toMatchObject({ code: "EEXIST" });
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });
});
