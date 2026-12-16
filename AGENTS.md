# Agent guide

This repository uses OpenSpec as its only change-management workflow. Create or continue exactly
one change before editing, and read its proposal, design, tasks, relevant capability specifications,
and project documentation. Run OpenSpec as `pnpm spec -- <command>` to disable CLI telemetry.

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
- Do not add telemetry, analytics SDKs, remote logging, remote synchronization, remote assets, or
  background third-party requests.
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
  account-authorized outputs. Old State Import/Export and Employee Import do not exist.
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

Read and update the relevant file: `docs/architecture.md`, `docs/privacy.md`,
`docs/performance.md`, `docs/usage.md`, and `docs/screenshots.md`. Keep README concise.

## Commands

Local development and validation run through Docker Compose; Docker and Git are the only host
requirements.

- `./bin/org-tools env init` creates a protected `.env` and external storage directories.
- `./bin/org-tools dev -d` starts PostgreSQL, migrations, app, and toolbox with hot reload.
- `./bin/org-tools run <command>` runs a repository command in the toolbox.
- `./bin/org-tools down` stops the stack without deleting external database data.
- `./bin/org-tools reset-super-admin-password` runs the local interactive recovery command.
- `./bin/org-tools docker-run` runs the supported raw Docker flow.
- Validation commands are `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`,
  `pnpm architecture:check`, `pnpm hygiene:dead-code`, `pnpm security:audit`,
  `./bin/org-tools-dev-check`, `pnpm build`, `pnpm test:browser`, `pnpm screenshots:generate`,
  `pnpm public:check`, `pnpm spec:validate`, and `git diff --check` through the toolbox.
- `pnpm validation:plan --base origin/main` explains affected validation without running it.
- `./bin/org-tools validate fast` runs all inexpensive checks concurrently;
  `./bin/org-tools validate changed --base origin/main` adds conservative affected runtime, browser,
  build, screenshot, migration, audit, image, and publication feedback in an isolated temporary
  PostgreSQL runtime. Fast is non-networked. `./bin/org-tools validate full` runs exhaustive browser,
  performance, migration/restart, gallery, and image evidence for validation infrastructure and
  releases.
- `./bin/org-tools validate gallery` performs both complete 56-PNG passes and exact SHA-256
  comparison against an isolated temporary PostgreSQL database.

Build before `public:check`. Never commit `.env`, `apps/ui/next-env.d.ts`, `.next`, browser
reports, generated performance fixtures, database material, or backup material.

## Delivery

1. Fetch origin, update clean `main` without rewriting history, and resolve any active change.
2. Create `change/<openspec-name>` and one matching OpenSpec change.
3. Implement code, tests, docs, locales, screenshots, and checked tasks together.
4. Run Changed validation as the local delivery certificate. Run Full locally only when changing
   validation infrastructure, preparing a release, or when the affected plan or user explicitly
   requires it. Nightly, manual, and Release Please Full Regression owns the exhaustive browser,
   performance, migration/restart, two-pass gallery, and image matrix.
5. Sync delta specs, archive the change, validate strictly, and confirm no active changes.
6. Commit, integrate fresh `origin/main`, merge into `main`, and push without force.
7. Verify clean matching refs, remove the merged branch, and confirm the expected GitHub workflows
   started. Do not wait for ordinary CI or GHCR completion. Release tasks and explicit publication
   requests still wait for the relevant Release Please, GitHub Release, and image result.

Do not delete unknown or unmerged work. If an external service blocks publication, leave the safest
clean local state and report the exact unfinished step.
