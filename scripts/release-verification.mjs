import assert from "node:assert/strict";

export const repository = "iwonz/org-tools";
const branch = "release-please--branches--main--components--org-tools";
const bot = "github-actions[bot]";
const manifest = ".release-please-manifest.json";
const versionPattern = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u;

function checkPull(pr, base) {
  assert(
    pr.user.login === bot &&
      !pr.draft &&
      pr.base.sha === base &&
      pr.base.ref === "main" &&
      pr.head.repo?.full_name === repository &&
      pr.base.repo.full_name === repository &&
      pr.head.ref === branch &&
      /^[a-f0-9]{40}$/u.test(pr.head.sha),
    "Unexpected release PR identity or base",
  );
}

// Never check out or execute code from the release branch.
export function reviewRelease(pr, base, git) {
  checkPull(pr, base);
  const head = pr.head.sha;
  assert.equal(git("show", "-s", "--format=%P", head), base, "Stale release branch");
  const show = (sha, path) => git("show", `${sha}:${path}`);
  const previous = JSON.parse(show(base, manifest))["."];
  const version = JSON.parse(show(head, manifest))["."];
  assert(versionPattern.test(previous) && versionPattern.test(version), "Expected stable SemVer");
  const [major, minor, patch] = previous.split(".").map(Number);
  git("fetch", "origin", "tag", `v${previous}`);
  const commits = git("log", "--format=%B", `v${previous}..${base}`);
  const breaking = /^\w+(?:\([^)]+\))?!: |^BREAKING[ -]CHANGE: /mu.test(commits);
  const feature = /^feat(?:\([^)]+\))?: /mu.test(commits);
  const expectedVersion = breaking
    ? `${major + 1}.0.0`
    : feature
      ? `${major}.${minor + 1}.0`
      : `${major}.${minor}.${patch + 1}`;
  assert.equal(version, expectedVersion, "Unexpected version increment");
  assert.equal(pr.title, `chore(main): release ${version}`);
  const changes = git("diff", "--no-renames", "--name-status", base, head).split("\n");
  assert.deepEqual(
    changes,
    [manifest, "CHANGELOG.md", "package.json"].map((path) => `M\t${path}`),
    "Unexpected release files",
  );
  assert(!git("diff", "--summary", base, head), "Unexpected file mode change");
  for (const [path, key] of [
    [manifest, "."],
    ["package.json", "version"],
  ]) {
    const before = show(base, path);
    assert.equal(JSON.parse(before)[key], previous);
    const expected = before.replace(`"${key}": "${previous}"`, `"${key}": "${version}"`);
    assert(expected !== before && show(head, path) === expected, `Unexpected edit to ${path}`);
  }
  const changelog = show(head, "CHANGELOG.md");
  const previousLog = show(base, "CHANGELOG.md").slice("# Changelog\n\n".length);
  assert(
    changelog.startsWith(
      `# Changelog\n\n## [${version}](https://github.com/${repository}/compare/v${previous}...v${version})`,
    ) &&
      changelog.endsWith(previousLog) &&
      changelog.includes(`/commit/${base})`),
    "Check release notes and integration commit",
  );
  return version;
}

async function poll(label, check) {
  console.log(label);
  const deadline = Date.now() + 60 * 60 * 1000;
  while (Date.now() < deadline) {
    const value = check();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 20000));
  }
  throw new Error(`Timed out: ${label}`);
}

export async function waitForRuns(api, sha, ref, event, workflows, prNumber) {
  const approved = new Set();
  const seen = new Set();
  await poll(`Waiting for ${workflows.join(", ")} on ${ref} ${sha}`, () => {
    const { workflow_runs: runs } = api(`actions/runs?head_sha=${sha}&per_page=100`);
    let passed = 0;
    for (const workflow of workflows) {
      const run = runs.find(
        (item) =>
          item.path === `.github/workflows/${workflow}.yml` &&
          item.event === event &&
          item.head_sha === sha &&
          item.head_branch === ref &&
          item.head_repository?.full_name === repository,
      );
      if (!run) continue;
      if (prNumber && run.pull_requests.length) {
        assert(
          run.pull_requests.some((pull) => pull.number === prNumber),
          "Unexpected release PR workflow",
        );
      }
      if (!seen.has(run.id)) {
        seen.add(run.id);
        console.log(run.html_url);
      }
      if (prNumber && (run.conclusion === "action_required" || run.status === "action_required")) {
        assert(
          run.actor.login === bot && run.pull_requests.length > 0,
          "Unexpected workflow approval request",
        );
        if (!approved.has(run.id)) {
          api(`actions/runs/${run.id}/approve`, "--method", "POST");
          approved.add(run.id);
        }
      } else if (run.status === "completed") {
        assert.equal(run.conclusion, "success", `${workflow} ${run.conclusion}: ${run.html_url}`);
        passed++;
      }
    }
    return passed === workflows.length;
  });
}

export function verifyPackage(version, sha, run) {
  const image = `ghcr.io/${repository}`;
  const inspect = (ref, field) =>
    JSON.parse(
      run(
        "docker",
        "buildx",
        "imagetools",
        "inspect",
        "--format",
        `{{json .${field}}}`,
        image + ref,
      ),
    );
  const [major, minor] = version.split(".");
  const { digest } = inspect(`:${version}`, "Manifest");
  assert(/^sha256:[a-f0-9]{64}$/u.test(digest), "Missing package digest");
  for (const tag of [`${major}.${minor}`, major, "latest"]) {
    assert.equal(inspect(`:${tag}`, "Manifest").digest, digest, `Mismatched package tag ${tag}`);
  }
  const images = inspect(`@${digest}`, "Image");
  for (const platform of ["linux/amd64", "linux/arm64"]) {
    assert.equal(
      images[platform]?.config.Labels["org.opencontainers.image.revision"],
      sha,
      `Missing or stale ${platform} image`,
    );
  }
  console.log(`${image}:${version}@${digest}`);
}

export async function deliverRelease(base, remote, run) {
  const git = (...args) => run("git", ...args);
  const api = (path, ...args) =>
    JSON.parse(run("gh", "api", `repos/${repository}/${path}`, ...args) || "null");
  const mainRuns = (sha) => waitForRuns(api, sha, "main", "push", ["ci", "release", "container"]);
  await mainRuns(base);
  const pulls = api(`pulls?base=main&head=iwonz:${branch}&state=all&per_page=10`);
  const pr = pulls.find(
    (item) => item.base.sha === base && (item.state === "open" || item.merged_at),
  );
  assert(pr, "Missing Release Please PR for this commit");
  checkPull(pr, base);
  console.log(pr.html_url);
  const head = pr.head.sha;
  let merge = pr.merge_commit_sha;
  if (pr.merged_at) {
    assert.equal(remote, merge, "Another change reached main");
  } else {
    assert.equal(remote, base, "Main advanced before release");
    git("fetch", "--no-tags", "origin", `refs/pull/${pr.number}/head`);
    assert.equal(git("rev-parse", "FETCH_HEAD"), head, "Release PR changed");
  }
  const commit = api(`commits/${head}`);
  assert(
    commit.author?.login === bot && commit.commit.verification.verified,
    "Expected a signed bot commit",
  );
  const version = reviewRelease(pr, base, git);
  const tag = `v${version}`;
  await waitForRuns(api, head, branch, "pull_request", ["ci", "full-regression"], pr.number);
  if (!pr.merged_at) {
    await poll("Checking release merge eligibility", () => {
      const current = api(`pulls/${pr.number}`);
      checkPull(current, base);
      assert(current.head.sha === head && current.state === "open", "Release PR changed");
      if (current.mergeable === null || current.mergeable_state === "unknown") return false;
      assert(current.mergeable && current.mergeable_state === "clean", "Release PR blocked");
      return true;
    });
    assert.equal(
      git("ls-remote", "origin", "refs/heads/main").split("\t")[0],
      base,
      "Main advanced before merge",
    );
    const result = api(
      `pulls/${pr.number}/merge`,
      "--method",
      "PUT",
      "-f",
      `sha=${head}`,
      "-f",
      "merge_method=merge",
    );
    assert(result.merged, "Release PR was not merged");
    merge = result.sha;
  }
  await mainRuns(merge);
  await waitForRuns(api, merge, tag, "workflow_dispatch", ["container"]);
  git("fetch", "origin", "tag", tag);
  assert.equal(git("rev-parse", `${tag}^{commit}`), merge, "Tag mismatch");
  assert.equal(
    git("show", "-s", "--format=%P", merge),
    `${base} ${head}`,
    "Unexpected merge parents",
  );
  assert.equal(
    git("rev-parse", `${merge}^{tree}`),
    git("rev-parse", `${head}^{tree}`),
    "Unexpected release tree",
  );
  const release = api(`releases/tags/${tag}`);
  assert(
    release.tag_name === tag &&
      release.published_at &&
      !release.draft &&
      !release.prerelease &&
      release.tarball_url?.endsWith(`/tarball/${tag}`) &&
      release.zipball_url?.endsWith(`/zipball/${tag}`),
    "Missing stable source release",
  );
  console.log(release.html_url);
  verifyPackage(version, merge, run);
  return merge;
}
