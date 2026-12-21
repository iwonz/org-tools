# Validation

Validation separates quick local confidence from exhaustive regression. Every profile prints its
commands and wall times without organization values or credentials.

## Development

Use `just modules` to list owners, `just context editor` to find source paths and specifications,
and `just test-module editor` for focused unit tests. `just impact` explains the same module
selection as `just plan` and accepts the same base and path arguments. For example, run
`just impact --path apps/ui/src/components/org-view-toolbar.tsx` for View and Editor feedback.
`just contracts` runs type checks and representative boundary parsers. `just spec-consistency`
checks current wording and module references. `just complexity` ranks production files by
conditional, loop, switch case and catch counts and reports their internal imports. Use these
numbers to select code for review. They have no pass threshold.

Install [just](https://github.com/casey/just#installation) alongside Docker and Git. CI tests
the recipes with just 1.59.0. Run `just` or `just --list` to discover commands before setup.
The underlying `./bin/org-tools` launcher remains available without just. No development
recipe requires a host JavaScript package manager.

Run `just init` once, then `just dev -d`. The launcher builds missing
images from a content key and reuses them on subsequent launches. Application source is mounted
for hot reload. A change to a dependency input triggers an image build on the next launch.
CI restores the Next compiler cache before Compose mounts development output. This lets the runner
extract files with its normal permissions. Keys cover architecture, build recipe, lockfile and Next
configuration.
Docker production builds use a separate platform-scoped BuildKit cache.
The runners pull Node from `public.ecr.aws/docker/library`. Before starting a runtime, GitHub
Actions resolves Alpine and PostgreSQL sequentially, reusing cached images or pulling from
ECR Public with `mirror.gcr.io/library` as a fallback. Both sources use the same pinned index
digest per image. A missing image on both sources fails the job before service startup.
Update the multi-platform digest alongside each new Alpine or PostgreSQL tag in Compose and
the launcher scripts. Buildx uses `mirror.gcr.io` for BuildKit and the release SBOM scanner.
These public pulls require no Docker Hub credentials. The publisher authenticates separately to GHCR.
Run `just dev-check` to wait for initial compilation and verify the UI in Chromium.

| Command | Effect |
| --- | --- |
| `just dev` or `just dev -d` | Start Turbopack in the foreground or detached |
| `just dev-webpack` | Start the webpack fallback |
| `just dev-build` | Rebuild the development images |
| `just logs` | Follow service logs |
| `just down` | Stop the stack and keep disposable volumes |
| `just dev-clean` | Stop and discard this project's dependency and Next volumes |
| `just format` | Write formatting changes |
| `just lint` and `just typecheck` | Check source style and types |
| `just test` | Run unit tests, optionally with a file filter |
| `just architecture` and `just dead-code` | Check imports and unused dependencies |
| `just audit` | Check locked dependencies for advisories |
| `just build` or `just build-webpack` | Build the application with Turbopack or webpack |
| `just public-check` | Build and scan production output |
| `just spec list` and `just spec-validate` | Inspect active changes and validate OpenSpec |
| `just plan` | Explain affected checks without running them |

External database and Backup bind paths survive both stop commands. Host build output and shared
Docker build caches are left intact. The normal toolbox includes Git. Browser checks and screenshot
commands select the browser image on demand. Static checks and builds use the toolbox without
starting PostgreSQL. Recipe arguments are positional. Pass filters as a single quoted argument.

When updating the UI dependencies, run `just test scripts/ui-dependencies.test.mjs`.
This checks the installed React renderer, shared modal handlers and the Tailwind compiler
resolved by both the UI and the PostCSS adapter. Update the compiler and adapter together.

## Public product site

Run `just test no-pages-runtime` to build and inspect the allowlisted static artifact.
Use `just test-browser --grep @landing` to exercise it in Chromium. The tests serve files
from a temporary directory under a simulated repository path, block other requests and
check all six locales, right-to-left navigation, light, dark and system modes, preference
storage, keyboard controls, zoom and narrow screens. The page ends at the gallery.
Check that the Docs and GitHub links also work without scripts.

The Product site workflow publishes changes to the tour, shared logo, message catalogs or
screenshot catalog from `main`. The repository uses the GitHub Actions source for Pages. Only the deployment
job has permission to publish. The artifact contains the landing files, licensed fonts,
logo and selected synthetic captures. The build embeds only the `Landing` namespace and
the shared labels listed in `scripts/build-landing.mjs`. Review translations in the six
application catalogs. The English HTML remains usable without JavaScript. It omits the application and deployment configuration.
After publication check the workflow URL, the header links and the image gallery.
The self-hosted editor, GitHub release and container continue to use their own delivery paths.

## Profiles

**Fast** is the required inner loop. It runs Biome, TypeScript, every Vitest test, the production
import graph, Knip, strict OpenSpec validation, `git diff --check`, and source publication safety in
parallel:

```sh
just fast
```

On hosts with more than four available CPUs, Fast caps Vitest at four workers to leave
room for concurrent static checks. Standalone tests keep the default worker count.

Fast makes no registry request and starts no browser or database. Static CI checks the justfile with
`sh scripts/check-just.sh`, then runs `just fast` and `just audit` without service dependencies. Fast targets 15 seconds
in a warm toolbox. Changed includes the audit when a package manifest or lockfile changes.

**Changed** combines the merge-base diff with staged, unstaged, and untracked paths. It always runs
Fast, explains every selected and skipped gate, then adds only owned evidence:

```sh
just changed --base origin/main
```

Maintainers can reproduce one planner class with `--path <repository-path>`; normal delivery omits
that option so staged, unstaged, untracked, and committed changes are all considered.

- Runtime code selects a production build, publication scan, and bounded runtime probe.
- Product domains select their tagged Core browser scenarios.
- Visual domains select manifest modules for one screenshot pass and require no committed-image
  diff. `ORG_TOOLS_SCREENSHOT_IDS` can select exact scenario IDs for direct gallery work.
- Persistence changes select migration and restart proof.
- Package or delivery inputs select the registry audit or production image inspection.
- Validation infrastructure selects Full because it changes the evidence mechanism.

The wrapper uses a dedicated Compose project with the suffix `-validation` (default `org-tools-validation`), port `3101` by default, and
temporary PostgreSQL and Backup bind directories. Cleanup cannot open or alter the configured
development database. Stateful checks build the production image from the checkout, wait for
migrations and HTTP readiness, and run commands in a separate toolbox. The runtime jobs in CI
also exercise development startup against the storage layout created by `env init`.
An ordinary Changed run targets five minutes or less; this is an observation
goal rather than a test timeout.

**Full Regression** is the exhaustive profile:

```sh
just full
```

It adds the complete browser catalog, the large Editor timing run, migration/restart,
two complete 56-frame gallery passes with equal SHA-256 hashes, and production image inspection.
Use it manually for validation-infrastructure work and releases. GitHub runs the same evidence every
night, on manual dispatch, and for `release-please--*` pull requests.

## Browser and performance evidence

```sh
just test-browser
just test-browser-core
just test-browser --grep 'preserves an arrow across'
```

Browser titles carry `@core`, `@regression`, optional `@performance`, and product-domain tags.
Ordinary CI and Changed run selected Core domains. Full splits every Regression scenario exactly
once over four isolated PostgreSQL/runtime/browser shards, with one worker per shard. Playwright has
no automatic retry, so a flake remains visible.

The anchored arrow test checks that the server accepted both endpoints before undo and redo.
A separate state scenario holds a real session response across an arrow write. It waits for
the saved selection matching the new arrow ID before sending the peer preference, then checks
that update, undo, redo and persistence after reload.

The 20,000-Employee / 4,000-Unit case always blocks excess scans, renders, writes, layout work,
spatial candidates, or serialization. Ordinary runs do not fail on shared-runner timing. Full warms
the workload and records three pan and input windows. It fails when median pan p95 exceeds 100 ms,
median input p95 exceeds 200 ms, or any measured latency exceeds 1000 ms. Full CI retains the metric
JSON as a data-free artifact.

## Gallery evidence

Affected capture is one pass selected by manifest module or scenario ID:

```sh
just screenshots-modules editor
just screenshots-ids editor-image-export
```

Full gallery verification remains available independently:

```sh
just gallery
```

Use `just screenshots` to regenerate the gallery. Browser and screenshot recipes use the
launcher's isolated validation stack and remove temporary storage on exit.
Both CI gallery jobs use native Linux ARM64 Chromium for the reference PNGs. Bitmap rasterization
can differ across CPU architectures even with the same browser version and bundled fonts.

Every capture waits for local fonts, embedded images, and consecutive visual stability. Full keeps
exactly 56 declared PNGs and compares two SHA-256 manifests. Ordinary work visually reviews only
changed frames; Full Regression reviews the complete gallery.

## Architecture gate

`just architecture` parses the production TypeScript graph with the installed compiler. It
rejects cycles and reverse dependencies across shared types, `i18n`/`lib`, server, stores,
components, and app/routes. API routes may use server, foundational logic, localization, and shared
types; shared contracts cannot depend on application code. Knip separately owns dead files and
dependency reachability.

## CI and delivery

Ordinary pull requests and `main` run parallel jobs for Fast plus dependency security, affected
build/runtime, affected Core browser domains, affected screenshots, and production image checks only
when delivery inputs changed. The stable `validate` job requires every selected job and accepts an
unselected job only as skipped.

Agent delivery waits for successful CI, Container and Release runs on both the integration and
release merge commits. The same-repository Release Please PR additionally needs successful CI and
Full Regression for its exact head. A tag dispatch has its own Container run even when main and
the tag point to the same SHA. Missing, stale, cancelled and failed runs cannot satisfy these
checks. See [publication and recovery](../CONTRIBUTING.md#publish).

## Timing comparison

The previous complete local validation baseline was 723.30 seconds. Its Fast stage took 9.20–13.59
seconds, included network audit and four browser-list processes, and every delivered change repeated
the complete browser/gallery/image work.

The warmed host Fast profile now takes 6.86 seconds, a 25–50% reduction from that range. In the
isolated toolbox, a documentation-only Changed run took 13.20 seconds inside the runner and 15.82
seconds including container startup. A representative server-security Changed run took 155.06
seconds inside the runner and 208.05 seconds end to end: 7 affected browser scenarios ran instead of
the complete 47-scenario catalog, and the run remained below the five-minute observation target.
Planning docs, runtime, security, persistence, visual, performance, and delivery inputs took less
than one millisecond per case.

The required Full Regression took 1,041.67 seconds, 44% longer than the former 723.30-second
ordinary gate because it now records three performance samples and verifies every expensive surface
without retries. It passed all 47 browser scenarios and both passes of all 56 PNGs. Median pan p95
was 28 ms, median input p95 was 20 ms, and the largest measured interaction was 81 ms. This cost is
now paid nightly, manually, and for release pull requests instead of after ordinary product work.

The first Full attempt exposed one real evidence defect: a long Editor scenario exhausted the shared
60-second default and had previously relied on a CI retry. The scenario now declares its justified
180-second budget while global retries remain disabled. A focused browser dry run also exposed that
per-file batching treated a file with no grep matches as a failure; filtered runs now batch the
catalog once and retain a failing result when the complete filter matches nothing. This tooling-only
change produced no PNG differences.
