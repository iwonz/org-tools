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
    expect(site).toContain('node scripts/build-landing.mjs "$RUNNER_TEMP/site"');
    expect(site).toMatch(/path: \$\{\{ runner\.temp \}\}\/site/u);
    const [build, deploy] = site.split("\n  deploy:");
    expect(build).not.toContain("pages: write");
    expect(deploy).toContain("pages: write");
    expect(deploy).toContain("actions/deploy-pages@");
  });

  it("matches the light product palette and bundled UI typeface", async () => {
    const product = await readFile("apps/ui/src/app/globals.css", "utf8");
    const landing = await readFile("docs/landing/style.css", "utf8");
    const theme = product.split(".dark {")[0];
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
      expect(landing).toContain(declaration);
    }
    const font = "apps/ui/node_modules/@fontsource/noto-sans";
    for (const weight of [400, 600, 700]) {
      const name = `noto-sans-latin-${weight}-normal.woff2`;
      const original = await readFile(join(font, "files", name));
      expect((await readFile(join("docs/landing", name))).equals(original), name).toBe(true);
      expect(landing).toContain(`url("${name}")`);
    }
    expect(await readFile("docs/landing/NotoSans-LICENSE.txt", "utf8")).toBe(
      await readFile(join(font, "LICENSE"), "utf8"),
    );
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
          ...shots,
        ].sort(),
      );
      for (const shot of shots) {
        const original = await readFile(join("docs/screenshots", shot));
        expect((await readFile(join(site, shot))).equals(original), shot).toBe(true);
      }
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
