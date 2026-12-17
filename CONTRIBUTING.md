# Contributing

Contributions must preserve the self-hosted privacy boundary, server-enforced access control,
synthetic public data, English engineering artifacts, six complete product catalogs, and accessible
UI conventions.

## Public contributions

Org Tools is an independent, general-purpose open source project. Use fictional names,
`example.test` email addresses, and reserved `555-01xx` phone numbers. Keep private affiliations,
internal domains, aliases, and identifiers out of examples, tests, docs, and review discussions.
Keep licenses, credits, and the names of supported integrations accurate. Check screenshots and
their metadata before publishing. Review your Git author and committer details and use a public
handle and your host's no-reply email address to protect your contact information.

## Prepare

1. Install Docker and Git.
2. Fetch `origin`, update clean `main`, and confirm no unrelated OpenSpec change is active.
3. Run `./bin/org-tools env init` and `./bin/org-tools dev -d`.
4. Create `change/<short-kebab-name>` and the matching change with
   `./bin/org-tools run --no-deps pnpm spec -- new change <short-kebab-name>`.
   Maintainers use the start command below for this step.
5. Complete and read proposal, design, delta specs and tasks before implementation.
   Purely editorial fixes to README.md, CONTRIBUTING.md and top-level docs Markdown may skip
   these artifacts. Changes to architecture, specifications or behavior always require OpenSpec.

Never commit `.env`, local paths, secrets, PostgreSQL data, SQLite files, dumps, backups, exported
organization data, or real identities. New persistence changes require checked SQL migrations;
application code may not create or alter schema. Every protected workflow needs direct API tests in
addition to UI gates.

## Validate

Run through the toolbox:

```sh
./bin/org-tools validate fast
./bin/org-tools validate changed --base origin/main
./bin/org-tools run pnpm format
./bin/org-tools run pnpm lint
./bin/org-tools run pnpm typecheck
./bin/org-tools run pnpm test:unit
./bin/org-tools run pnpm architecture:check
./bin/org-tools run pnpm hygiene:dead-code
./bin/org-tools run pnpm security:audit
./bin/org-tools-dev-check
./bin/org-tools run pnpm build
./bin/org-tools run pnpm test:browser
./bin/org-tools run pnpm screenshots:generate
./bin/org-tools run pnpm public:check
./bin/org-tools run pnpm spec:validate
```

Changed selects migrations, restart, affected browser domains, screenshots, and image inspection
from the actual diff. Use `./bin/org-tools validate full` for validation infrastructure and release
work. Full tests empty PostgreSQL and restart, the non-root production image, all browser scenarios,
and both 56-PNG passes. Sync and archive OpenSpec before integration.

## Publish

Contributors submit reviewed changes through a pull request. Agents delivering directly to the
upstream repository follow [AGENTS.md](AGENTS.md). The maintainer CLI needs a full Git checkout,
Docker with Compose and Buildx, Node 22.13 or later, and an authenticated GitHub CLI with upstream
push, workflow approval and PR merge access. These extra tools are only for publication.
Run it on the host. Keep GitHub credentials out of Compose.

```sh
node scripts/agent-delivery.mjs start improve-filter
# Complete OpenSpec, implement, run focused tests and check off tasks.
node scripts/agent-delivery.mjs archive
# Stage specific reviewed paths, then inspect the complete staged diff.
git diff --cached --check
git diff --cached
node scripts/agent-delivery.mjs ship "feat(editor): add a filter"
```

For editorial work use `start correct-guide --editorial`, skip archive and use
`ship "fix(docs): correct the guide" --editorial`. The same release checks apply.
For other work use `feat` for a minor increment, `fix` for a patch and `!` for a major increment.
The highest change since the last release determines the version. Leave version files to Release
Please. The CLI creates one commit from the reviewed index using the authenticated public handle
and numeric no-reply address. It requires an unchanged base and checks the staged tree again
after validation. If main advances, preserve the branch, reconcile in a fresh checkout and rerun
validation and review.

After a successful push the command prints the integration SHA and run links. Each group of
checks has a one-hour deadline. If publication is interrupted, inspect failing jobs and correct
the cause. Retry transient service failures on the same revision. Then run
`node scripts/agent-delivery.mjs resume <full-integration-sha>` from clean main. This rechecks
the original evidence, recognizes an already merged release and avoids another commit or merge.
For a rejected push, check remote refs before retrying a normal push of the validated commit.
Never overwrite remote changes. Remove only the matching local branch once its merge is confirmed.
If the user requests local-only work, stop before ship and report what remains unpublished.

A successful command confirms the stable [GitHub Release](https://github.com/iwonz/org-tools/releases)
and the [public GHCR package](https://github.com/iwonz/org-tools/pkgs/container/org-tools).
No self-hosted installation is changed.
