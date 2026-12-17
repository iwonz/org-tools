#!/usr/bin/env node
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deliverRelease, repository } from "./release-verification.mjs";

const run = (command, ...args) =>
  execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trimEnd();
const git = (...args) => run("git", ...args);
const toolbox = (...args) => execFileSync("./bin/org-tools", args, { stdio: "inherit" });
const spec = (...args) => toolbox("run", "--no-deps", "pnpm", "spec", "--", ...args);
const ref = (name) => git("rev-parse", name);
const clean = () =>
  assert(!git("status", "--porcelain"), "Resolve local changes before continuing");
const onMain = () => assert.equal(git("branch", "--show-current"), "main", "Expected main");
const namePattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;

function closed(except) {
  const active = readdirSync("openspec/changes", { withFileTypes: true }).filter(
    (entry) => entry.isDirectory() && entry.name !== "archive" && entry.name !== except,
  );
  assert(!active.length, "Resolve active OpenSpec work first");
}

function fetchMain() {
  git("fetch", "--no-tags", "origin", "main");
  assert.equal(ref("FETCH_HEAD"), ref("origin/main"), "Check origin tracking configuration");
  return ref("origin/main");
}

function start(name, editorial) {
  assert(namePattern.test(name), "Expected a lowercase kebab-case change name");
  onMain();
  clean();
  const base = fetchMain();
  git("merge", "--ff-only", base);
  assert.equal(ref("HEAD"), base, "Local main has unpublished work");
  closed();
  git("switch", "-c", `change/${name}`);
  if (!editorial) spec("new", "change", name);
}

// Disable rename detection so both paths must qualify for an editorial change.
export function checkScope(paths, name, editorial, read = (path) => readFileSync(path, "utf8")) {
  assert(paths.length, "No staged changes");
  if (editorial) {
    assert(
      paths.every((path) => /^(?:README|CONTRIBUTING|docs\/[a-z0-9-]+)\.md$/u.test(path)),
      "Expanded scope requires OpenSpec",
    );
    return;
  }
  const prefix = "openspec/changes/archive/";
  const folders = new Set(
    paths.filter((path) => path.startsWith(prefix)).map((path) => path.split("/")[3]),
  );
  const [folder] = folders;
  assert(
    folders.size === 1 && /^\d{4}-\d\d-\d\d-/u.test(folder) && folder.slice(11) === name,
    "Archive exactly the matching change",
  );
  const root = prefix + folder;
  for (const file of ["proposal.md", "design.md", "tasks.md", ".openspec.yaml"]) {
    assert(paths.includes(`${root}/${file}`), `Missing archived ${file}`);
  }
  const tasks = read(`${root}/tasks.md`);
  assert(/- \[x\]/iu.test(tasks) && !/- \[ \]/u.test(tasks), "Complete the OpenSpec task list");
  const deltas = paths.filter(
    (path) => path.startsWith(`${root}/specs/`) && path.endsWith("/spec.md"),
  );
  assert(
    deltas.length && deltas.every((path) => paths.includes(path.replace(root, "openspec"))),
    "Sync all capability deltas before publishing",
  );
}

function reviewTree() {
  assert(
    !git("diff", "--name-only") && !git("ls-files", "--others", "--exclude-standard"),
    "Stage only reviewed changes and resolve untracked or unstaged work",
  );
  git("diff", "--cached", "--check");
  return git("write-tree");
}

function changeBranch() {
  const branch = git("branch", "--show-current");
  const name = branch.slice("change/".length);
  assert(branch.startsWith("change/") && namePattern.test(name), "Expected change/<name>");
  return { branch, name };
}

function archive() {
  const { name } = changeBranch();
  closed(name);
  const root = `openspec/changes/${name}`;
  const tasks = readFileSync(`${root}/tasks.md`, "utf8");
  assert(/- \[x\]/iu.test(tasks) && !/- \[ \]/u.test(tasks), "Finish all tasks before archive");
  for (const path of ["proposal.md", "design.md", "specs"]) {
    assert(readdirSync(root).includes(path), `Missing ${path}`);
  }
  spec("validate", "--all", "--strict", "--no-interactive");
  const capabilities = readdirSync(`${root}/specs`, { withFileTypes: true }).filter((entry) =>
    entry.isDirectory(),
  );
  spec("archive", name, "--yes");
  // OpenSpec appends a blank line to synced specs, which git diff --check rejects.
  for (const { name: capability } of capabilities) {
    const path = `openspec/specs/${capability}/spec.md`;
    const text = readFileSync(path, "utf8");
    if (text.endsWith("\n\n")) writeFileSync(path, text.replace(/\n+$/u, "\n"));
  }
  closed();
  spec("validate", "--all", "--strict", "--no-interactive");
}

function ship(subject, editorial) {
  const { branch, name } = changeBranch();
  assert(
    /^(?:feat|fix)(?:\([a-z0-9-]+\))?!?: [^\r\n]+$/u.test(subject),
    "Use a release-producing Conventional Commit subject",
  );
  if (editorial) assert(subject.startsWith("fix(docs): "), "Editorial changes use fix(docs)");
  closed();
  const base = fetchMain();
  assert.equal(ref("HEAD"), base, "Reconcile the branch with origin/main before shipping");
  assert.equal(ref("main"), base, "Synchronize local main first");
  const tree = reviewTree();
  const paths = git("diff", "--cached", "--no-renames", "--name-only", "-z")
    .split("\0")
    .filter(Boolean);
  checkScope(paths, name, editorial);
  const { login, id } = JSON.parse(run("gh", "api", "user"));
  assert(
    /^[a-z0-9-]+$/iu.test(login) && Number.isSafeInteger(id),
    "Expected a GitHub user identity",
  );
  const email = `${id}+${login}@users.noreply.github.com`;
  const identity = ["-c", `user.name=${login}`, "-c", `user.email=${email}`];
  for (const role of ["AUTHOR", "COMMITTER"]) {
    assert(
      git(...identity, "var", `GIT_${role}_IDENT`).startsWith(`${login} <${email}> `),
      "Unexpected Git identity override",
    );
  }
  toolbox("validate", "changed", "--base", "origin/main");
  spec("validate", "--all", "--strict", "--no-interactive");
  closed();
  assert.equal(fetchMain(), base, "Main advanced during validation");
  assert.equal(git("branch", "--show-current"), branch);
  assert.equal(ref("HEAD"), base);
  assert.equal(reviewTree(), tree, "Reviewed tree changed during validation");
  git(...identity, "commit", "-m", subject);
  const sha = ref("HEAD");
  assert.equal(ref("HEAD^{tree}"), tree, "Commit changed the validated tree");
  assert.equal(ref("HEAD^"), base, "Commit has an unexpected parent");
  assert.equal(
    git("show", "-s", "--format=%an <%ae>%n%cn <%ce>", sha),
    `${login} <${email}>\n${login} <${email}>`,
    "Check commit identities before publishing",
  );
  clean();
  assert.equal(ref("main"), base);
  git("switch", "main");
  git("merge", "--ff-only", sha);
  console.log(`After push, resume with node scripts/agent-delivery.mjs resume ${sha}`);
  git("push", "origin", `${sha}:refs/heads/main`);
  if (ref(branch) === sha) git("branch", "-d", branch);
  return sha;
}

async function main([action, value, flag, ...extra]) {
  if (action === "archive" && !value) return archive();
  assert(
    value &&
      !extra.length &&
      (!flag || (flag === "--editorial" && action !== "resume")) &&
      ["start", "ship", "resume"].includes(action),
    "Usage: node scripts/agent-delivery.mjs start <name> [--editorial] | archive | ship <subject> [--editorial] | resume <published-sha>",
  );
  for (const args of [[], ["--push"]]) {
    const origin = git("remote", "get-url", ...args, "--all", "origin");
    assert(
      [`https://github.com/${repository}`, `git@github.com:${repository}`].includes(
        origin.replace(/\.git$/u, ""),
      ),
      "Check origin before publishing",
    );
  }
  if (action === "start") return start(value, flag);
  const sha = action === "ship" ? ship(value, flag) : value;
  assert(/^[a-f0-9]{40}$/u.test(sha), "Expected the full integration SHA");
  onMain();
  clean();
  closed();
  const remote = fetchMain();
  assert([remote, sha].includes(ref("HEAD")), "Unexpected local main");
  const merge = await deliverRelease(sha, remote, run);
  onMain();
  clean();
  assert.equal(fetchMain(), merge, "Main advanced during release");
  git("merge", "--ff-only", merge);
  assert.equal(ref("HEAD"), merge);
  clean();
  closed();
  console.log(`Delivery complete on main ${merge}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error("Delivery incomplete:", error.message);
    process.exitCode = 1;
  });
}
