# Agent guide

Every implementation request includes the entire [delivery cycle](#mandatory-agent-delivery)
unless the user explicitly limits it. Continue through publication without a separate release
prompt. Read-only analysis stops at the requested findings. Never upgrade a running installation
as part of repository delivery.

OpenSpec is the only change registry. Before editing architecture, specifications, business
logic, UI behavior, security, configuration, dependencies, tests, tooling or agent rules, use
exactly one matching change. If uncertain, use OpenSpec. Only editorial corrections in README.md,
CONTRIBUTING.md or top-level docs Markdown that leave all contracts unchanged may use
`--editorial`. This skips only the OpenSpec artifacts. If scope expands, create the matching
change before continuing. Use `just spec <command>` to run the telemetry-free
`pnpm spec -- <command>` wrapper inside Compose.

## Independent open source project

- Present Org Tools as a general-purpose open source product. Keep public materials free of direct
  and indirect ties to employers, customers, and private deployments. This includes names, aliases,
  logos, domains and subdomains, account handles, private registries, internal links and IDs, and
  local paths. Keep required credits, licenses, project links, and supported integrations accurate.
- Apply this rule to code, comments, examples, tests, dependencies, configuration, commits, pull
  requests, agent instructions, OpenSpec, docs, screenshots, and release artifacts. Use fictional
  data throughout. Keep private examples out of rules, test cases, encoded strings, and reports
  published in the repository.
- Before publishing, review staged paths and content, rendered images and metadata, and both Git
  identities. Use a public handle and the account's verified no-reply address for agent commits.
  Report issues privately by path and category without reproducing sensitive values.

## Product invariants

- One installation serves one organization. PostgreSQL is the only runtime store. Organization
  documents, security data, per-account UI, sessions, audit, and rate limits stay inside the
  configured deployment.
- Do not add telemetry, analytics SDKs, remote logging, remote assets or third-party data transfers.
  Only explicit server-side reads of approved HR sources may synchronize employee data into the
  installation. Keep these reads permission-checked and scoped to the configured source.
- The browser receives only an account's authorized projection. Hidden fields, Tags, Employees,
  Units, staffing slots, Views, counts, search values, labels, Download data, and PNG content must
  be absent from payloads as well as hidden in UI. Every mutation requires server authorization.
- Authentication uses same-origin secure sessions, session-bound CSRF, exact Origin and Fetch
  Metadata checks. Never log passwords, setup/session/CSRF tokens, backup passphrases, or hidden
  values.
- Database schema changes use checked forward-only SQL migrations under an advisory lock. The app
  role never owns the schema and the app must reject pending or unknown migrations.
- PostgreSQL data and backups use absolute external bind paths from `.env`. Never commit `.env`,
  database files/directories, dumps, backups, organization fixtures, or credentials. `.env.example`
  is the only tracked environment file.
- Backup/Restore is the supported complete transfer boundary. Data Download and image export are
  account-authorized outputs. Only a Super Administrator may import selected employee JSON
  rows after review. Never use this workflow for complete State Import/Export.
- Employee avatars are bounded embedded PNG, JPEG, or WebP data URLs. Never fetch remote avatars.
- Employee IDs are stable UUID v4 values. Duplicate detection is separate from identity. Linked
  account and Employee email changes are atomic Administration actions.
- The system View owns canonical Unit relationships and Manager scopes. Custom Views isolate their
  Unit documents while Employees, custom fields, and Tags remain global.
- Persistent Editor presentation changes require matching DOM and PNG behavior and tests.
- Source, fixtures, tests, specs, and docs are English. Non-English copy belongs only in the six
  message catalogs. Fixtures use `example.test`, fictional names, reserved `555-01xx` phones, and
  embedded or initial avatars.

## Documentation

Use `just modules` and `just context <name>` to locate the relevant sources and specifications.
Review [module boundaries](docs/decisions/0001-module-boundaries.md) before changing ownership.
Keep `scripts/module-map.mjs` current when moving files or changing feedback dependencies.
Focused `just test-module <name>` evidence complements the required delivery checks.

Read and update the relevant file: `docs/architecture.md`, `docs/privacy.md`,
`docs/performance.md`, `docs/usage.md`, and `docs/screenshots.md`. Keep README concise.

## Commands

Prefer the root justfile for development and validation. Run `just` to list recipes.
The underlying Docker Compose launcher remains available with only Docker and Git.
Keep JavaScript dependencies and package manager commands inside the toolbox.

- Use `just init` once, then `just dev -d`, `just dev-check`, `just logs` and `just down`.
- Use `just up`, `just migrate`, `just reset-super-admin-password` and `just docker-run`
  only for the corresponding deployment tasks.
- Static checks include `just format`, `just lint`, `just typecheck`, `just test`,
  `just architecture`, `just dead-code`, `just audit` and `just spec-validate`.
- `just build` builds production. `just public-check` builds and scans it.
- `just plan` explains affected validation. `just fast` runs offline checks.
  `just changed --base origin/main` adds affected evidence. `just full` includes exhaustive
  browser, performance, migration, restart, gallery and image checks.
- `just test-browser`, `just screenshots` and `just gallery` use temporary validation storage.
  Never run fixture-resetting browser tests against a working development database.
- When changing the justfile, run `sh scripts/check-just.sh` and test affected recipes.

Never commit `.env`, `apps/ui/next-env.d.ts`, `.next`, browser
reports, generated performance fixtures, database material, or backup material.

## Mandatory agent delivery

Run the maintainer commands from the checkout root. Read [the runbook](CONTRIBUTING.md#publish)
for prerequisites and recovery. Perform every step yourself within the user's authorization.

1. Fetch origin and inspect local status, branches and active changes. Resume matching work.
   Preserve other work and use an isolated checkout if needed. On clean main, run
   `just delivery start <name>` before editing. This fast-forwards main,
   verifies equality with origin/main, creates `change/<name>` and starts OpenSpec.
2. Explore the affected code, current capability specs and project docs. Complete and read
   proposal, design, delta specs and tasks before implementation. Keep code, regression tests,
   docs, locales, screenshots and checked tasks together. Resolve any failures.
3. Run focused tests before archive. Ship runs Changed on the complete staged diff.
   Run local Full for validation infrastructure, release engineering or when the plan or user
   requires it. Review deltas and completed tasks.
   Run `just delivery archive` to sync, archive and strictly validate.
   Confirm no active changes. For editorial work pass `--editorial` to start and ship, skip archive.
4. Stage only reviewed paths. Inspect the entire staged diff, assets, metadata and Git identities.
   Leave the branch at the synchronized base with the final changes staged. Run
   `just delivery ship "feat(scope): describe the change"` with an accurate
   Conventional Commit subject. Use fix for corrections and maintenance, fix(docs) for editorial
   patches and ! for breaking changes. Release Please owns SemVer, changelog and tags.
5. The command validates the final tree, commits, integrates and pushes without force, removes
   its merged branch and waits for CI, Release and Container. It verifies the generated release PR,
   approves only its held runs, requires CI and Full Regression, merges the checked head and
   waits for the merge and tag workflows. Never bypass a failed gate or merge unrelated PRs.
6. Finish only with clean matching local and remote main, no active change, a verified stable
   GitHub source release and public GHCR package at the same revision. Report version, SHA,
   release, package digest and workflow evidence. On interruption repair the cause and resume
   from the integration SHA. If blocked, preserve work and report the exact unfinished step.
   Never delete unknown or unmerged work, force-push, move tags or claim partial success as done.
