import { describe, expect, it, vi } from "vitest";
import { checkScope } from "./agent-delivery.mjs";
import { deliverRelease, repository, verifyPackage, waitForRuns } from "./release-verification.mjs";

describe("agent delivery scope", () => {
  const archive = "openspec/changes/archive/2026-01-01-add-filter";
  const paths = ["proposal.md", "design.md", "tasks.md", ".openspec.yaml", "specs/editor/spec.md"]
    .map((file) => `${archive}/${file}`)
    .concat("openspec/specs/editor/spec.md");

  it("requires the complete matching archive and synchronized deltas", () => {
    const check = (input, tasks = "- [x] Done") =>
      checkScope(input, "add-filter", false, () => tasks);
    check(paths);
    expect(() => check(paths.slice(1))).toThrow(/proposal/);
    expect(() => check(paths.slice(0, -1))).toThrow(/Sync/);
    expect(() => check(paths, "- [x] Started\n- [ ] Finish")).toThrow(/task/);
    expect(() => check(["README.md"])).toThrow(/Archive/);
    expect(() => check([...paths, "openspec/changes/archive/another/tasks.md"])).toThrow(/Archive/);
  });

  it("limits editorial work to named documentation", () => {
    checkScope(["README.md", "docs/usage.md"], "edit", true);
    for (const path of [
      "openspec/specs/editor/spec.md",
      "docs/file.js",
      "apps/ui/index.ts",
      "AGENTS.md",
      ".github/workflows/ci.yml",
    ]) {
      expect(() => checkScope(["README.md", path], "edit", true)).toThrow(/OpenSpec/);
    }
  });
});

const base = "a".repeat(40);
const head = "b".repeat(40);
const merge = "c".repeat(40);
const branch = "release-please--branches--main--components--org-tools";
const bot = "github-actions[bot]";
const digest = `sha256:${"d".repeat(64)}`;
const repo = { full_name: repository };
const tag = "v1.2.0";
const image = { config: { Labels: { "org.opencontainers.image.revision": merge } } };
const docker = (...args) =>
  JSON.stringify(
    args.includes("{{json .Image}}") ? { "linux/amd64": image, "linux/arm64": image } : { digest },
  );
const workflow = (name, sha, ref, event) => ({
  path: `.github/workflows/${name}.yml`,
  head_sha: sha,
  head_branch: ref,
  head_repository: repo,
  status: "completed",
  conclusion: "success",
  event,
  actor: { login: bot },
  id: 42,
  pull_requests: [{ number: 5 }],
  html_url: `https://github.com/${repository}/actions/runs/42`,
});

function fixture() {
  const pr = {
    base: { ref: "main", sha: base, repo },
    head: { ref: branch, sha: head, repo },
    number: 5,
    title: "chore(main): release 1.2.0",
    state: "open",
    user: { login: bot },
    mergeable: true,
    mergeable_state: "clean",
    html_url: `https://github.com/${repository}/pull/5`,
  };
  const release = {
    published_at: "2026-01-01",
    tag_name: tag,
    tarball_url: `/tarball/${tag}`,
    zipball_url: `/zipball/${tag}`,
    html_url: `https://github.com/${repository}/releases/tag/${tag}`,
  };
  const runs = [
    ...[base, merge].flatMap((sha) =>
      ["ci", "release", "container"].map((name) => workflow(name, sha, "main", "push")),
    ),
    ...["ci", "full-regression"].map((name) => workflow(name, head, branch, "pull_request")),
    workflow("container", merge, tag, "workflow_dispatch"),
  ];
  const files = {
    [`${base}:package.json`]: '{"version": "1.1.0"}',
    [`${head}:package.json`]: '{"version": "1.2.0"}',
    [`${base}:.release-please-manifest.json`]: '{".": "1.1.0"}',
    [`${head}:.release-please-manifest.json`]: '{".": "1.2.0"}',
    [`${base}:CHANGELOG.md`]: "# Changelog\n\nEarlier",
    [`${head}:CHANGELOG.md`]: `# Changelog\n\n## [1.2.0](https://github.com/${repository}/compare/v1.1.0...v1.2.0)\n([change](https://github.com/${repository}/commit/${base}))\nEarlier`,
  };
  const git = (op, ...args) => {
    const last = args.at(-1);
    if (op === "diff")
      return args.includes("--summary")
        ? ""
        : "M\t.release-please-manifest.json\nM\tCHANGELOG.md\nM\tpackage.json";
    if (op === "show") return files[last] ?? (last === head ? base : `${base} ${head}`);
    if (op === "log") return "feat: add filters";
    if (op === "fetch") return "";
    if (op === "ls-remote") return `${base}\trefs/heads/main`;
    if (op === "rev-parse") return last === "FETCH_HEAD" ? head : merge;
    throw Error(op);
  };
  const writes = [];
  const api = (path, ...args) => {
    if (path.includes("actions/runs?")) return { workflow_runs: runs };
    if (path.includes("/pulls?")) return [pr];
    if (path.endsWith("/pulls/5")) return pr;
    if (path.endsWith(`/commits/${head}`))
      return { author: { login: bot }, commit: { verification: { verified: true } } };
    if (path.endsWith("/pulls/5/merge")) {
      writes.push(args);
      return { merged: true, sha: merge };
    }
    if (path.includes("/releases/tags/")) return release;
    throw Error(path);
  };
  const run = (cmd, ...args) => {
    if (cmd === "gh") return JSON.stringify(api(...args.slice(1)));
    if (cmd === "docker") return docker(...args);
    return git(...args);
  };
  return { pr, files, release, runs, writes, run };
}

describe("verified release", () => {
  it("merges only the checked head and can resume without a second merge", async () => {
    const { run, pr, writes } = fixture();
    expect(await deliverRelease(base, base, run)).toBe(merge);
    Object.assign(pr, { state: "closed", merged_at: "2026-01-01", merge_commit_sha: merge });
    expect(await deliverRelease(base, merge, run)).toBe(merge);
    expect(writes).toEqual([["--method", "PUT", "-f", `sha=${head}`, "-f", "merge_method=merge"]]);
  });

  it("rejects foreign PRs, unreviewed edits, stale bases and failed regression", async () => {
    for (const mutate of [
      ({ pr }) => {
        pr.head.repo = { full_name: "outside/fork" };
      },
      ({ pr }) => {
        pr.user.login = "another";
      },
      ({ pr }) => {
        pr.base.sha = head;
      },
      ({ pr }) => {
        pr.mergeable_state = "blocked";
      },
      ({ files }) => {
        files[`${head}:package.json`] = '{"version": "1.2.0","scripts": {}}';
      },
      ({ runs }) => {
        runs.find((run) => run.path.includes("full-regression")).conclusion = "failure";
      },
    ]) {
      const state = fixture();
      mutate(state);
      await expect(deliverRelease(base, base, state.run)).rejects.toThrow();
      expect(state.writes).toEqual([]);
    }
  });

  it("stops on concurrent integration or an unexpected version before writing", async () => {
    const state = fixture();
    await expect(deliverRelease(base, merge, state.run)).rejects.toThrow(/advanced/);
    state.files[`${head}:.release-please-manifest.json`] = '{".": "1.1.1"}';
    await expect(deliverRelease(base, base, state.run)).rejects.toThrow(/increment/);
    expect(state.writes).toEqual([]);
  });

  it("does not accept main publication for a failed tag or a draft release", async () => {
    const state = fixture();
    state.runs.at(-1).conclusion = "failure";
    await expect(deliverRelease(base, base, state.run)).rejects.toThrow(/container failure/);
    const draft = fixture();
    draft.release.draft = true;
    await expect(deliverRelease(base, base, draft.run)).rejects.toThrow(/source release/);
  });

  it("approves a held bot run only on the reviewed PR and waits for success", async () => {
    vi.useFakeTimers();
    try {
      const run = workflow("ci", head, branch, "pull_request");
      run.conclusion = "action_required";
      const api = vi.fn((path) => {
        if (path.endsWith("/approve")) run.conclusion = "success";
        return { workflow_runs: [{ ...run, head_sha: base, conclusion: "success" }, run] };
      });
      await expect(waitForRuns(api, head, branch, "pull_request", ["ci"], 6)).rejects.toThrow(
        /Unexpected release PR workflow/,
      );
      run.actor.login = "another";
      await expect(waitForRuns(api, head, branch, "pull_request", ["ci"], 5)).rejects.toThrow(
        /approval/,
      );
      run.actor.login = bot;
      const pending = waitForRuns(api, head, branch, "pull_request", ["ci"], 5);
      await vi.advanceTimersByTimeAsync(20000);
      await pending;
      expect(api).toHaveBeenCalledWith("actions/runs/42/approve", "--method", "POST");
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects mismatched aliases, missing platforms and stale revisions", () => {
    expect(() =>
      verifyPackage("1.2.0", merge, (...args) =>
        args.at(-1).endsWith(":latest") ? "{}" : docker(...args),
      ),
    ).toThrow(/latest/);
    expect(() =>
      verifyPackage("1.2.0", merge, (...args) =>
        args.includes("{{json .Image}}")
          ? JSON.stringify({ "linux/amd64": image })
          : docker(...args),
      ),
    ).toThrow(/arm64/);
    expect(() => verifyPackage("1.2.0", base, docker)).toThrow(/amd64/);
  });
});
