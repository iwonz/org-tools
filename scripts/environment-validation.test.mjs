import { spawnSync } from "node:child_process";
import {
  chmod,
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = new URL("../bin/org-tools", import.meta.url);

const createCheckout = async () => {
  const root = await mkdtemp(join(tmpdir(), "org-tools-env-test-"));
  const storageRoot = await mkdtemp(join(tmpdir(), "org-tools-env-storage-"));
  await mkdir(join(root, "bin"));
  await mkdir(join(storageRoot, "postgres"));
  await mkdir(join(storageRoot, "backups"));
  await cp(source, join(root, "bin", "org-tools"));
  const example = await readFile(new URL("../.env.example", import.meta.url), "utf8");
  const environment = example
    .replace(
      "ORG_TOOLS_SETUP_TOKEN=GENERATE_WITH_BIN_ORG_TOOLS_ENV_INIT",
      `ORG_TOOLS_SETUP_TOKEN=${"a".repeat(64)}`,
    )
    .replace(
      "POSTGRES_PASSWORD=GENERATE_WITH_BIN_ORG_TOOLS_ENV_INIT",
      `POSTGRES_PASSWORD=${"b".repeat(64)}`,
    )
    .replace(
      "ORG_TOOLS_DB_PASSWORD=GENERATE_WITH_BIN_ORG_TOOLS_ENV_INIT",
      `ORG_TOOLS_DB_PASSWORD=${"c".repeat(64)}`,
    )
    .replace("/absolute/path/outside/repository/postgres", join(storageRoot, "postgres"))
    .replace("/absolute/path/outside/repository/backups", join(storageRoot, "backups"));
  await writeFile(join(root, ".env"), environment, { mode: 0o600 });
  await chmod(join(root, ".env"), 0o600);
  return root;
};

const validate = (root, environmentFile) =>
  spawnSync("sh", [join(root, "bin", "org-tools"), "env", "validate"], {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env,
      ...(environmentFile ? { ORG_TOOLS_ENV_FILE: environmentFile } : {}),
    },
  });

describe("environment validation", () => {
  it("keeps the generated storage private while allowing traversal from the database mount", async () => {
    const home = await mkdtemp(join(tmpdir(), "org-tools-init-"));
    const root = join(home, ".org-tools");
    const mount = join(root, "postgres");
    const envFile = join(home, ".env");
    const init = () =>
      spawnSync("sh", ["bin/org-tools", "env", "init"], {
        env: { ...process.env, HOME: home, ORG_TOOLS_ENV_FILE: envFile },
      });
    const mode = async (path) => (await stat(path)).mode & 0o777;
    try {
      expect(init().status).toBe(0);
      expect(await mode(root)).toBe(0o700);
      expect(await mode(join(root, "backups"))).toBe(0o700);
      expect(await mode(envFile)).toBe(0o600);
      expect(await mode(mount)).toBe(0o711);
      await chmod(mount, 0o700);
      expect(init().status).toBe(0);
      expect(await mode(mount)).toBe(0o700);
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });

  it("accepts the exact generated environment contract", async () => {
    const root = await createCheckout();
    const result = validate(root);
    expect(result, result.stderr).toMatchObject({ status: 0, stdout: ".env is valid.\n" });
  });

  it("keeps Fast offline and cleans up failed isolated startup before running browser commands", async () => {
    const home = await mkdtemp(join(tmpdir(), "org-tools-run-"));
    const env = {
      ...process.env,
      HOME: home,
      TMPDIR: home,
      PATH: `${home}:${process.env.PATH}`,
      ORG_TOOLS_ENV_FILE: join(home, ".env"),
    };
    const run = (...args) =>
      spawnSync("sh", ["bin/org-tools", ...args], { env, encoding: "utf8", timeout: 5000 });
    try {
      await writeFile(
        join(home, "docker"),
        `#!/bin/sh
case "$*" in
  *"run --rm --no-deps toolbox pnpm validate:fast") echo fast ;;
  *"up --wait"*)
    test "$ORG_TOOLS_COMPOSE_PROJECT_NAME" = org-tools-validation || exit 10
    test "$ORG_TOOLS_ENV_FILE" != "$HOME/.env" || exit 11
    grep -q '^ORG_TOOLS_IMAGE=org-tools:validation$' "$ORG_TOOLS_ENV_FILE" || exit 12
    exit 42 ;;
  *"run --rm"*) echo unexpected-run; exit 99 ;;
  *"down --remove-orphans"*) touch "$HOME/cleaned" ;;
  ps*) exit 0 ;;
  *) echo other ;;
esac
`,
        { mode: 0o700 },
      );
      expect(run("env", "init").status).toBe(0);
      const before = await readdir(home);
      expect(run("validate", "fast")).toMatchObject({ status: 0, stdout: "fast\n" });
      const result = run("validate", "exec", "pnpm", "test:browser");
      expect(result.status).toBe(42);
      expect(result.stdout).not.toContain("unexpected-run");
      expect((await readdir(home)).sort()).toEqual([...before, "cleaned"].sort());
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });

  it.each([
    ["ORG_TOOLS_PORT=3000", "ORG_TOOLS_PORT=70000"],
    ["ORG_TOOLS_SESSION_DAYS=31", "ORG_TOOLS_SESSION_DAYS=0"],
    ["ORG_TOOLS_SEALING_KEY=", "ORG_TOOLS_SEALING_KEY=short"],
    ["ORG_TOOLS_PREVIOUS_SEALING_KEY=", "ORG_TOOLS_PREVIOUS_SEALING_KEY=short"],
    [
      "ORG_TOOLS_PUBLIC_ORIGIN=http://localhost:3000",
      "ORG_TOOLS_PUBLIC_ORIGIN=https://example.test/path",
    ],
    ["POSTGRES_DB=org_tools", "POSTGRES_DB=Org-Tools"],
    [
      `ORG_TOOLS_SETUP_TOKEN=${"a".repeat(64)}`,
      "ORG_TOOLS_SETUP_TOKEN=Replace_with_a_generated_setup_token_value",
    ],
  ])("rejects inconsistent deployment input", async (from, to) => {
    const root = await createCheckout();
    const path = join(root, ".env");
    await writeFile(path, (await readFile(path, "utf8")).replace(from, to), { mode: 0o600 });
    expect(validate(root).status).not.toBe(0);
  });

  it("rejects an environment file readable by other users", async () => {
    const root = await createCheckout();
    await chmod(join(root, ".env"), 0o644);
    expect(validate(root).status).not.toBe(0);
  });

  it("supports an explicit environment file for isolated tooling", async () => {
    const root = await createCheckout();
    const environmentFile = join(root, "validation.env");
    await rename(join(root, ".env"), environmentFile);
    expect(
      validate(root, environmentFile),
      "the explicit environment file must be authoritative",
    ).toMatchObject({
      status: 0,
      stdout: ".env is valid.\n",
    });
  });
});
