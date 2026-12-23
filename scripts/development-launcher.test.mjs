import { spawnSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const inputs = [
  "Dockerfile",
  ".dockerignore",
  ".npmrc",
  "compose.dev.yaml",
  "package.json",
  "pnpm-workspace.yaml",
  "pnpm-lock.yaml",
  "apps/ui/package.json",
  "packages/types/package.json",
  "packages/screenshots/package.json",
];

describe("development image reuse", () => {
  it("keeps CI installation settings and browsers out of the application startup path", async () => {
    const dockerfile = await readFile("Dockerfile", "utf8");
    const [dependencies, targets] = dockerfile.split("FROM dependencies AS development");
    expect(dependencies).toContain("CI=true pnpm_config_store_dir=/pnpm/store");
    expect(dependencies).toContain("COPY .npmrc pnpm-lock.yaml pnpm-workspace.yaml");
    expect(targets.split("FROM toolbox AS browser")[0]).not.toContain("playwright install");
    expect(targets).toContain("target=/workspace/apps/ui/.next/cache");
    expect(dockerfile).not.toContain("COPY . .");
  });

  async function withLauncher(check) {
    const home = await mkdtemp(join(tmpdir(), "org-tools-launch-"));
    try {
      const cwd = join(home, "checkout");
      for (const file of [...inputs, "bin/org-tools"]) await cp(file, join(cwd, file));
      await writeFile(
        join(home, "docker"),
        `#!/bin/sh
case "$*" in
  "image inspect"*"@sha256:"*) exit 1 ;;
  "image inspect"*) echo "$3"; test "$CACHE" = hit ;;
  *"config --images prepare") echo "public.ecr.aws/docker/library/alpine:3@sha256:${"a".repeat(64)}" ;;
  *"config --images db") echo "public.ecr.aws/docker/library/postgres:18@sha256:${"b".repeat(64)}" ;;
  "pull "*)
    echo "$2" >&2
    case "$2" in mirror.gcr.io/*) test "$MIRROR" = available ;; *) exit 1 ;; esac ;;
  *" up "*) echo "$ORG_TOOLS_ALPINE_REGISTRY $ORG_TOOLS_POSTGRES_REGISTRY $ORG_TOOLS_DEV_KEY $*" ;;
  *" build "*) echo "build $ORG_TOOLS_TOOLBOX_TARGET"; test "$CACHE" != broken ;;
  *) echo "$ORG_TOOLS_TOOLBOX_TARGET:$ORG_TOOLS_DEV_KEY $*" ;;
esac
`,
        { mode: 0o700 },
      );
      const run = (args, env = {}) =>
        spawnSync("sh", ["bin/org-tools", ...args], {
          cwd,
          encoding: "utf8",
          env: {
            ...process.env,
            HOME: home,
            ORG_TOOLS_ENV_FILE: join(cwd, ".env"),
            PATH: `${home}:${process.env.PATH}`,
            CACHE: "hit",
            ...env,
          },
        });
      expect(run(["env", "init"]).status).toBe(0);
      await check({ cwd, run });
    } finally {
      await rm(home, { force: true, recursive: true });
    }
  }

  it("reuses cached images, never starts a failed build and scopes cleaning to Compose", async () => {
    await withLauncher(async ({ run }) => {
      const launch = run(["dev", "-d"]);
      expect(launch.status, launch.stderr).toBe(0);
      expect(launch.stdout).toContain("up --no-build -d");
      expect(launch.stdout).not.toContain("build toolbox");
      const broken = run(["dev"], { CACHE: "broken" });
      expect(broken.status).not.toBe(0);
      expect(broken.stdout).not.toContain(" up ");
      expect(run(["dev"], { ORG_TOOLS_COMPILER: "unknown" }).status).toBe(2);
      const hosted = run(["dev", "-d"], { GITHUB_ACTIONS: "true", MIRROR: "available" });
      expect(hosted.status, hosted.stderr).toBe(0);
      expect(hosted.stdout).toContain("mirror.gcr.io/library mirror.gcr.io/library");
      const attempts = hosted.stderr.trim().split("\n");
      expect(attempts).toEqual(
        [`alpine:3@sha256:${"a".repeat(64)}`, `postgres:18@sha256:${"b".repeat(64)}`].flatMap(
          (ref) => [`public.ecr.aws/docker/library/${ref}`, `mirror.gcr.io/library/${ref}`],
        ),
      );
      const unavailable = run(["dev"], { GITHUB_ACTIONS: "true", MIRROR: "missing" });
      expect(unavailable.status).not.toBe(0);
      expect(unavailable.stdout).not.toContain(" up ");
      expect(run(["dev-build"]).stdout).toContain("build toolbox");
      expect(run(["run", "--no-deps", "pnpm", "test:browser"]).stdout).toContain("browser:");
      expect(run(["down"]).stdout).not.toContain("--volumes");
      expect(run(["dev-clean"]).stdout).toContain("down --volumes");
    });
  });

  it("keys cached images on actual inputs and ignores documentation", async () => {
    await withLauncher(async ({ cwd, run }) => {
      const launch = run(["dev", "-d"]);
      expect(launch.status, launch.stderr).toBe(0);
      await writeFile(join(cwd, "README.md"), "New developer notes");
      expect(run(["dev", "-d"]).stdout).toEqual(launch.stdout);
      for (const file of inputs) {
        const original = await readFile(join(cwd, file));
        await writeFile(join(cwd, file), "changed");
        const changed = run(["dev", "-d"]);
        expect(changed.status, changed.stderr).toBe(0);
        expect(changed.stdout, file).not.toEqual(launch.stdout);
        await writeFile(join(cwd, file), original);
      }
    });
  });
});
