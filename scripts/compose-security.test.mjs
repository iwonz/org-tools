import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

function serviceBlock(source, serviceName) {
  const match = source.match(new RegExp(`^  ${serviceName}:\\n(?<body>(?: {4}.*\\n|\\n)*)`, "mu"));
  if (!match?.groups?.body) {
    throw new Error(`Missing ${serviceName} service`);
  }
  return match.groups.body;
}

describe("Compose application security", () => {
  it("bootstraps the pinned package manager only in the build stages", async () => {
    const dockerfile = await readFile("Dockerfile", "utf8");
    const { packageManager } = JSON.parse(await readFile("package.json", "utf8"));
    expect(packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/u);
    const base = dockerfile.match(
      /^FROM (public\.ecr\.aws\/docker\/library\/node:\S+) AS base$/mu,
    )?.[1];
    expect(base).toBeDefined();
    expect(dockerfile).toContain(`FROM ${base} AS runtime`);
    const bootstrap = dockerfile.split("FROM base AS dependencies")[0];
    expect(bootstrap).toContain('require("./package.json").packageManager');
    expect(bootstrap).toContain(
      'npm install --global --no-audit --no-fund --ignore-scripts "$manager"',
    );
    expect(bootstrap).toContain('test "pnpm@$(pnpm --version)" = "$manager"');
    expect(dockerfile).toContain("pnpm install --frozen-lockfile");
  });

  it("uses the built-in Dockerfile frontend and public base and helper images", async () => {
    const [dockerfile, compose, launcher, raw] = await Promise.all(
      ["Dockerfile", "compose.yaml", "bin/org-tools", "bin/org-tools-docker-run"].map((file) =>
        readFile(file, "utf8"),
      ),
    );
    expect(dockerfile).not.toMatch(/^#\s*syntax\s*=/imu);
    const library = "public.ecr.aws/docker/library/";
    for (const [service, image] of [
      ["db", "postgres"],
      ["prepare", "alpine"],
    ]) {
      const ref = serviceBlock(compose, service).match(/image: (\S+)/u)?.[1];
      const variable = `ORG_TOOLS_${image.toUpperCase()}_REGISTRY`;
      const prefix = `\${${variable}:-${library.slice(0, -1)}}/`;
      expect(ref.startsWith(`${prefix}${image}:`)).toBe(true);
      expect(ref).toMatch(/@sha256:[a-f0-9]{64}$/u);
      expect(raw).toContain(library + ref.slice(prefix.length));
      if (service === "prepare") expect(launcher).toContain(ref);
    }
  });

  it("waits for the final PostgreSQL TCP listener in both launchers", async () => {
    const production = await readFile("compose.yaml", "utf8");
    const raw = await readFile("bin/org-tools-docker-run", "utf8");
    for (const source of [serviceBlock(production, "db"), raw]) {
      expect(source).toContain("pg_isready -h 127.0.0.1 -U");
    }
  });

  it("keeps static CI independent of database and migration startup", async () => {
    const ci = await readFile(".github/workflows/ci.yml", "utf8");
    const job = serviceBlock(ci, "static");
    expect(job).toContain("sh scripts/check-just.sh");
    expect(job).toContain("run: just fast");
    expect(job).toContain("run: just audit");
    expect(job).not.toContain("just dev");
    expect(job).not.toContain("./bin/org-tools dev");
  });

  it("restores the host compiler cache before Docker creates the Next mount point", async () => {
    for (const [workflow, job] of [
      ["ci", "runtime"],
      ["full-regression", "static"],
    ]) {
      const source = await readFile(`.github/workflows/${workflow}.yml`, "utf8");
      const steps = serviceBlock(source, job);
      const restore = steps.indexOf("path: apps/ui/.next/cache");
      expect(restore).toBeGreaterThan(steps.indexOf("actions/checkout@"));
      expect(restore).toBeLessThan(steps.indexOf("./bin/org-tools dev -d"));
    }
  });

  it("uses an isolated built server for browser and screenshot jobs", async () => {
    for (const [workflow, gallery] of [
      ["ci", "screenshots"],
      ["full-regression", "gallery"],
    ]) {
      const source = await readFile(`.github/workflows/${workflow}.yml`, "utf8");
      for (const job of ["browser", gallery]) {
        const body = serviceBlock(source, job);
        expect(body).toContain("./bin/org-tools validate ");
        expect(body).not.toContain("./bin/org-tools dev");
      }
      expect(serviceBlock(source, gallery)).toContain("ubuntu-24.04-arm");
      expect(source).toContain("./bin/org-tools-dev-check");
    }
  });

  it("limits the development write exception without weakening production", async () => {
    const [productionSource, developmentSource] = await Promise.all([
      readFile("compose.yaml", "utf8"),
      readFile("compose.dev.yaml", "utf8"),
    ]);
    const productionApp = serviceBlock(productionSource, "app");
    const developmentApp = serviceBlock(developmentSource, "app");
    const developmentToolbox = serviceBlock(developmentSource, "toolbox");

    expect(productionApp).toContain('cap_drop: ["ALL"]');
    expect(productionApp).toContain("read_only: true");
    expect(productionApp).toContain('user: "10001:10001"');
    expect(productionApp).not.toContain("cap_add:");

    expect(developmentApp).toContain('cap_add: ["DAC_OVERRIDE"]');
    expect(developmentApp).toContain("read_only: false");
    expect(developmentApp).toContain('user: "0:0"');
    expect(developmentApp).toContain('CI: "true"');
    expect(developmentSource.match(/cap_add:/gu)).toHaveLength(1);

    expect(developmentToolbox).toContain('GIT_CONFIG_COUNT: "1"');
    expect(developmentToolbox).toContain("GIT_CONFIG_KEY_0: safe.directory");
    expect(developmentToolbox).toContain("GIT_CONFIG_VALUE_0: /workspace");
    expect(developmentApp).not.toContain("GIT_CONFIG_");
    expect(productionApp).not.toContain("CI:");
    expect(productionSource).not.toContain("GIT_CONFIG_");
  });
});
