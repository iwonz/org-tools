#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { readdir, readFile, stat } from "node:fs/promises";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const productionBuild = join(repositoryRoot, "apps", "ui", ".next");
const productionOutputs = [join(productionBuild, "static"), join(productionBuild, "server", "app")];
const scannerPath = "scripts/check-public-safety.mjs";
const screenshotManifestPath = join(repositoryRoot, "docs", "screenshot-demo.json");
const screenshotsDirectory = join(repositoryRoot, "docs", "screenshots");
const primaryScreenshotModules = [
  "authentication",
  "administration",
  "theme",
  "language",
  "teams",
  "employees",
  "editor",
  "calendar",
  "download",
];
const supportingScreenshotModules = ["access"];
const sourceOnly = process.argv.includes("--source-only");
const requiredDockerIgnoreRules = [
  ".env",
  ".env.*",
  ".org-tools",
  ".playwright-cli",
  ".pnpm-store",
  "**/node_modules",
  "**/playwright-report",
  "**/playwright-report-shard-*",
  "**/test-results",
  "*.bak",
  "*.backup",
  "*.db",
  "*.dump",
  "*.org-tools-backup",
  "*.pgdump",
  "*.sql.gz",
  "*.sqlite",
  "*.sqlite3",
  "*.sqlite3-*",
];

const blockedPathSegments = new Set([
  ".cache",
  ".next",
  ".playwright-cli",
  ".pnpm-store",
  ".turbo",
  "coverage",
  "dist",
  "node_modules",
  "playwright-report",
  "test-results",
]);
const blockedMediaExtensions = new Set([
  ".avi",
  ".aac",
  ".flac",
  ".m4a",
  ".mkv",
  ".mov",
  ".mp3",
  ".mp4",
  ".mpeg",
  ".mpg",
  ".ogg",
  ".wav",
  ".webm",
  ".wmv",
]);
const binaryExtensions = new Set([
  ".avif",
  ".eot",
  ".gif",
  ".ico",
  ".jpeg",
  ".jpg",
  ".otf",
  ".png",
  ".ttf",
  ".woff",
  ".woff2",
  ".webp",
]);

const joined = (...parts) => parts.join("");
const identifiers = "apps/ui/src/server/modules/integrations/identifiers.json";
const contentRules = [
  {
    name: "absolute user home path",
    pattern: new RegExp(joined("(?:/", "Users|/home)/[^/\\s]+/|", "[A-Z]:\\\\Users\\\\"), "u"),
    skipProductionServerScripts: true,
  },
  {
    name: "embedded deployment secret",
    pattern:
      /(?:ORG_TOOLS_SETUP_TOKEN|ORG_TOOLS_(?:PREVIOUS_)?SEALING_KEY|ORG_TOOLS_DB_PASSWORD|POSTGRES_PASSWORD)=[A-Fa-f0-9_-]{32,}/u,
  },
  {
    allowedPaths: new Set(["apps/ui/messages/ru.json", identifiers]),
    name: "Cyrillic text",
    pattern: /[\u0400-\u052f]/u,
    skipProductionScripts: true,
  },
  {
    name: "legacy remote photo field",
    pattern: new RegExp(joined("\\b", "photo", "Url", "\\b"), "u"),
  },
  {
    name: "remote avatar value",
    pattern: new RegExp(joined('"avatarBase64Url"\\s*:\\s*"', "https?://"), "iu"),
  },
  {
    name: "remote face service",
    pattern: new RegExp(
      joined(
        "un",
        "splash\\.com|pra",
        "vatar\\.cc|random",
        "user\\.me|picsum\\.photos|ui-avatars\\.com",
      ),
      "iu",
    ),
  },
  {
    name: "removed onboarding or media tooling",
    pattern: new RegExp(
      joined("react-", "joyride|", "joyride|", "ffmpeg|", "demogen|", "demo:generate"),
      "iu",
    ),
  },
  {
    allowedPathPrefixes: ["openspec/changes/archive/"],
    allowedPaths: new Set(["openspec/specs/project-tooling/spec.md"]),
    name: "removed structured import contract",
    pattern: /OrgToolsImport|org-tools-import/u,
  },
  {
    name: "embedded audio or video content type",
    pattern: new RegExp(joined("(?:audio|", "video)/[a-z0-9.+-]+"), "iu"),
  },
];

function repositoryFiles() {
  const result = spawnSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    {
      cwd: repositoryRoot,
      encoding: "utf8",
      maxBuffer: 32 * 1024 * 1024,
    },
  );

  if (result.status !== 0) {
    throw new Error(
      result.error?.message ||
        result.stderr?.trim() ||
        "Unable to enumerate the repository worktree.",
    );
  }

  return result.stdout.split("\0").filter(Boolean);
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(path)));
    } else if (entry.isFile()) {
      files.push(path);
    }
  }

  return files;
}

function normalizedRelativePath(path) {
  return relative(repositoryRoot, path).split(sep).join("/");
}

export function isForbiddenDataPath(path) {
  const normalized = path.toLowerCase();
  const extension = extname(normalized);
  return (
    [".bak", ".backup", ".db", ".dump", ".pgdump", ".sqlite", ".sqlite3"].includes(extension) ||
    /\.sqlite3-/u.test(normalized) ||
    normalized.endsWith(".org-tools-backup") ||
    normalized.endsWith(".sql.gz") ||
    /(?:^|\/)pg_(?:commit_ts|dynshmem|logical|multixact|notify|replslot|serial|snapshots|stat|stat_tmp|subtrans|tblspc|twophase|wal|xact)(?:\/|$)/u.test(
      normalized,
    )
  );
}

async function validateDockerIgnore(violations) {
  const content = await readFile(join(repositoryRoot, ".dockerignore"), "utf8");
  const rules = new Set(
    content
      .split(/\r?\n/u)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#")),
  );
  for (const rule of requiredDockerIgnoreRules) {
    if (!rules.has(rule)) {
      violations.push({ path: ".dockerignore", rule: `missing required exclusion: ${rule}` });
    }
  }
}

function firstLineNumber(content, index) {
  let line = 1;
  for (let cursor = 0; cursor < index; cursor += 1) {
    if (content.charCodeAt(cursor) === 10) line += 1;
  }
  return line;
}

function removeOpaqueIntegrityValues(path, content) {
  if (path !== "pnpm-lock.yaml") return content;
  return content.replace(
    /integrity:\s+sha(?:256|384|512)-[A-Za-z0-9+/=]+/gu,
    "integrity: <checksum>",
  );
}

function matchesFor(content, pattern) {
  return [...content.matchAll(pattern)].map((match) => match[1]);
}

async function validateScreenshotDemo(violations) {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(screenshotManifestPath, "utf8"));
  } catch {
    violations.push({ path: "docs/screenshot-demo.json", rule: "invalid screenshot manifest" });
    return;
  }

  if (!Array.isArray(manifest)) {
    violations.push({ path: "docs/screenshot-demo.json", rule: "manifest must be an array" });
    return;
  }

  const validScenarios = manifest.filter(
    (scenario) =>
      scenario !== null &&
      typeof scenario === "object" &&
      typeof scenario.id === "string" &&
      typeof scenario.module === "string" &&
      typeof scenario.featured === "boolean" &&
      typeof scenario.title === "string" &&
      typeof scenario.file === "string" &&
      typeof scenario.description === "string" &&
      Array.isArray(scenario.capabilities) &&
      scenario.capabilities.length > 0 &&
      scenario.capabilities.every(
        (capability) => typeof capability === "string" && capability.trim().length > 0,
      ),
  );
  if (validScenarios.length !== manifest.length) {
    violations.push({
      path: "docs/screenshot-demo.json",
      rule: "every screenshot must declare id, module, featured, title, file, description, and capabilities",
    });
    return;
  }

  const ids = validScenarios.map((scenario) => scenario.id);
  const files = validScenarios.map((scenario) => scenario.file);
  const modules = validScenarios.map((scenario) => scenario.module);
  const featuredScenarios = validScenarios.filter((scenario) => scenario.featured);
  const featuredModules = featuredScenarios.map((scenario) => scenario.module).sort();
  if (new Set(ids).size !== manifest.length) {
    violations.push({ path: "docs/screenshot-demo.json", rule: "screenshot ids must be unique" });
  }
  if (
    new Set(files).size !== manifest.length ||
    validScenarios.some(
      (scenario) =>
        !/^(?:demo|feature)-[a-z-]+\.png$/u.test(scenario.file) ||
        (scenario.featured && !scenario.file.startsWith("demo-")) ||
        (!scenario.featured && !scenario.file.startsWith("feature-")),
    )
  ) {
    violations.push({
      path: "docs/screenshot-demo.json",
      rule: "manifest filenames must be unique demo or feature PNGs",
    });
  }
  if (
    modules.some(
      (module) =>
        !primaryScreenshotModules.includes(module) && !supportingScreenshotModules.includes(module),
    )
  ) {
    violations.push({
      path: "docs/screenshot-demo.json",
      rule: "every screenshot module must be a primary or approved supporting workflow",
    });
  }
  if (
    featuredScenarios.length !== primaryScreenshotModules.length ||
    featuredModules.join("\0") !== [...primaryScreenshotModules].sort().join("\0")
  ) {
    violations.push({
      path: "docs/screenshot-demo.json",
      rule: "exactly one screenshot per primary workflow must be featured",
    });
  }
  const actualFiles = (await readdir(screenshotsDirectory))
    .filter((file) => file.endsWith(".png"))
    .sort();
  if (actualFiles.join("\0") !== [...files].sort().join("\0")) {
    violations.push({
      path: "docs/screenshots",
      rule: "PNG files must exactly match the screenshot manifest",
    });
  }

  const readme = await readFile(join(repositoryRoot, "README.md"), "utf8");
  const screenshotGuide = await readFile(join(repositoryRoot, "docs", "screenshots.md"), "utf8");
  const readmeLinks = matchesFor(readme, /(docs\/screenshots\/[^)\s]+\.png)/gu);
  const guideLinks = matchesFor(screenshotGuide, /(screenshots\/[^)\s]+\.png)/gu);
  const expectedReadmeLinks = featuredScenarios
    .map((scenario) => `docs/screenshots/${scenario.file}`)
    .sort();
  const expectedGuideLinks = files.map((file) => `screenshots/${file}`).sort();

  if (
    readmeLinks.length !== featuredScenarios.length * 2 ||
    [...new Set(readmeLinks)].sort().join("\0") !== expectedReadmeLinks.join("\0")
  ) {
    violations.push({
      path: "README.md",
      rule: "README must preview and directly link only the nine featured screenshots",
    });
  }
  if (
    guideLinks.length !== manifest.length * 2 ||
    [...new Set(guideLinks)].sort().join("\0") !== expectedGuideLinks.join("\0")
  ) {
    violations.push({
      path: "docs/screenshots.md",
      rule: "screenshot guide must preview and directly link every manifest screenshot exactly once",
    });
  }
}

async function main() {
  const violations = [];
  const worktreePaths = repositoryFiles();
  const outputExists = await stat(join(productionBuild, "BUILD_ID"))
    .then((entry) => entry.isFile())
    .catch(() => false);

  await validateDockerIgnore(violations);
  await validateScreenshotDemo(violations);
  if (!outputExists && !sourceOnly) {
    violations.push({
      path: "apps/ui/.next/BUILD_ID",
      rule: "production output is missing; run pnpm build before this check",
    });
  }

  const absolutePaths = new Set();
  for (const path of worktreePaths) {
    const absolutePath = resolve(repositoryRoot, path);
    const exists = await stat(absolutePath)
      .then((entry) => entry.isFile())
      .catch(() => false);
    if (exists) absolutePaths.add(absolutePath);
  }
  if (outputExists && !sourceOnly) {
    for (const output of productionOutputs) {
      const exists = await stat(output)
        .then((entry) => entry.isDirectory())
        .catch(() => false);
      if (exists) {
        for (const path of await walk(output)) absolutePaths.add(resolve(path));
      }
    }
  }
  for (const absolutePath of [...absolutePaths].sort()) {
    const path = normalizedRelativePath(absolutePath);
    const pathSegments = path.split("/");
    const isProductionFile =
      path.startsWith("apps/ui/.next/static/") || path.startsWith("apps/ui/.next/server/app/");

    if (!isProductionFile) {
      const blockedSegment = pathSegments.find((segment) => blockedPathSegments.has(segment));
      if (blockedSegment) {
        violations.push({
          path,
          rule: `forbidden generated or cache directory: ${blockedSegment}`,
        });
      }
    }

    const extension = extname(path).toLowerCase();
    if (!isProductionFile && isForbiddenDataPath(path)) {
      violations.push({ path, rule: "local database files must never be published" });
      continue;
    }
    if (path === ".org-tools/config.json" || (path.startsWith(".env") && path !== ".env.example")) {
      violations.push({ path, rule: "local runtime config must never be published" });
      continue;
    }
    if (blockedMediaExtensions.has(extension)) {
      violations.push({ path, rule: `forbidden audio or video artifact: ${extension}` });
    }
    if (extension === ".tsbuildinfo") {
      violations.push({ path, rule: "generated TypeScript build cache must not be published" });
    }
    if (path.endsWith("apps/ui/next-env.d.ts")) {
      violations.push({ path, rule: "generated Next.js type declaration must not be published" });
    }
    if (binaryExtensions.has(extension) || path === scannerPath) continue;

    const content = removeOpaqueIntegrityValues(path, await readFile(absolutePath, "utf8"));
    if (
      path === identifiers &&
      !Object.entries(JSON.parse(content)).every(
        ([key, value]) =>
          /^[A-Za-z_]+$/u.test(key) && typeof value === "string" && /^[\p{L}_]{1,96}$/u.test(value),
      )
    )
      violations.push({ path, rule: "expected 1C identifiers" });
    for (const {
      allowedPathPrefixes = [],
      allowedPaths = new Set(),
      name,
      pattern,
      skipProductionServerScripts = false,
      skipProductionScripts = false,
    } of contentRules) {
      if (allowedPaths.has(path)) continue;
      if (allowedPathPrefixes.some((prefix) => path.startsWith(prefix))) continue;
      if (
        isProductionFile &&
        skipProductionScripts &&
        (extension === ".js" || extension === ".map")
      ) {
        continue;
      }
      if (
        skipProductionServerScripts &&
        path.startsWith("apps/ui/.next/server/app/") &&
        (extension === ".js" || extension === ".map")
      ) {
        continue;
      }
      const match = pattern.exec(content);
      if (!match || match.index === undefined) continue;
      violations.push({ path, rule: name, line: firstLineNumber(content, match.index) });
    }
  }

  if (violations.length > 0) {
    console.error(`Public-safety check failed with ${violations.length} violation(s):`);
    for (const violation of violations) {
      const location = violation.line ? `${violation.path}:${violation.line}` : violation.path;
      console.error(`- ${location}: ${violation.rule}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(
    `Public-safety ${sourceOnly ? "source " : ""}check passed (${absolutePaths.size} files scanned).`,
  );
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) await main();
