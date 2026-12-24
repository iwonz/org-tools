# Keep arguments out of shell source and leave .env handling to the launcher.
set positional-arguments
set quiet
set dotenv-load := false

[default]
[private]
help:
    just --list --unsorted

# Create a protected .env and external storage once
[group('development')]
init:
    ./bin/org-tools env init

# Check the local environment and storage paths
[group('development')]
env-check:
    ./bin/org-tools env validate

# Start hot reload (pass -d for detached mode)
[group('development')]
dev *args:
    ./bin/org-tools dev "$@"

# Serve the isolated 1C simulator at http://127.0.0.1:8181
[group('development')]
dev-1c:
    ./bin/org-tools simulator

# Run offline 1C scenarios
[group('checks')]
test-1c:
    ./bin/org-tools run --no-deps pnpm test:unit onec

# Run the HTTP contract suite in the toolbox
[group('checks')]
test-1c-integration:
    ./bin/org-tools run --no-deps pnpm test:unit scripts/onec

# Exercise the 1C reader, review and worker against disposable PostgreSQL
[group('checks')]
test-1c-postgres:
    ./bin/org-tools validate exec env ORG_TOOLS_TEST_1C=isolated pnpm test:unit scripts/onec/database

# Read explicit HTTPS metadata using a JSON object on stdin
[group('checks')]
probe-1c:
    ./bin/org-tools probe

# Start the webpack fallback
[group('development')]
dev-webpack *args:
    ORG_TOOLS_COMPILER=webpack ./bin/org-tools dev "$@"

# Rebuild the development images
[group('development')]
dev-build:
    ./bin/org-tools dev-build

# Check development readiness in Chromium
[group('development')]
dev-check:
    ./bin/org-tools-dev-check

# Stop and discard disposable development volumes
[group('development')]
dev-clean:
    ./bin/org-tools dev-clean

# Format source files in place
[group('checks')]
format:
    ./bin/org-tools run --no-deps pnpm format

# Check formatting and lint rules
[group('checks')]
lint:
    ./bin/org-tools run --no-deps pnpm lint

# Check TypeScript across workspaces
[group('checks')]
typecheck:
    ./bin/org-tools run --no-deps pnpm typecheck

# Run all unit tests or pass Vitest filters
[group('checks')]
test *args:
    ./bin/org-tools run --no-deps pnpm test:unit "$@"

# Check production import boundaries
[group('checks')]
architecture:
    ./bin/org-tools run --no-deps pnpm architecture:check

# List product modules
[group('checks')]
modules:
    ./bin/org-tools run --no-deps node scripts/module-tools.mjs modules

# Show a module's production paths, specifications and feedback
[group('checks')]
context name:
    ./bin/org-tools run --no-deps node scripts/module-tools.mjs context "$1"

# Run focused tests for a module
[group('checks')]
test-module name:
    ./bin/org-tools run --no-deps node scripts/module-tools.mjs test-module "$1"

# Report branch counts and import counts without a pass threshold
[group('checks')]
complexity:
    ./bin/org-tools run --no-deps node scripts/module-tools.mjs complexity

# Check current capability wording and module ownership
[group('checks')]
spec-consistency:
    ./bin/org-tools run --no-deps pnpm test:unit scripts/current-contracts.test.mjs scripts/module-map.test.mjs

# Check application types and boundary parsers
[group('checks')]
contracts:
    ./bin/org-tools run --no-deps pnpm typecheck
    ./bin/org-tools run --no-deps pnpm test:unit admin-service auth-crypto authorized-projection organization-repository state.test

# Explain feedback for a diff or explicit paths
[group('validation')]
impact *args:
    ./bin/org-tools run --no-deps pnpm validation:plan "$@"

# Detect unused files and dependencies
[group('checks')]
dead-code:
    ./bin/org-tools run --no-deps pnpm hygiene:dead-code

# Check dependency advisories
[group('checks')]
audit:
    ./bin/org-tools run --no-deps pnpm security:audit

# Build the production application
[group('build')]
build:
    ./bin/org-tools run --no-deps pnpm build

# Build with the webpack fallback
[group('build')]
build-webpack:
    ./bin/org-tools run --no-deps pnpm --filter @org-tools/ui build:webpack

# Build and scan production output for publication
[group('build')]
public-check: build
    ./bin/org-tools run --no-deps pnpm public:check

# Scan tracked sources without building
[group('build')]
public-check-source:
    ./bin/org-tools run --no-deps pnpm public:check:source

# Explain affected checks (default base is origin/main)
[group('validation')]
plan *args:
    ./bin/org-tools run --no-deps pnpm validation:plan "$@"

# Run all offline static checks and unit tests
[group('validation')]
fast:
    ./bin/org-tools validate fast

# Run affected checks against an isolated runtime
[group('validation')]
changed *args:
    ./bin/org-tools validate changed "$@"

# Run the complete regression, gallery and image checks
[group('validation')]
full:
    ./bin/org-tools validate full

# Run browser tests on temporary storage, optionally with --grep
[group('browser')]
test-browser *args:
    ./bin/org-tools validate exec pnpm test:browser "$@"

# Run the core browser scenarios
[group('browser')]
test-browser-core:
    ./bin/org-tools validate exec pnpm test:browser:core

# Generate a local synthetic workload under ignored test-results
[group('browser')]
fixture-performance:
    mkdir -p test-results
    ./bin/org-tools run --no-deps env TMPDIR=/workspace/test-results pnpm fixture:performance

# Check the browser suite partition without starting services
[group('browser')]
test-browser-shards:
    ./bin/org-tools run --browser --no-deps pnpm test:browser:shards

# Regenerate the screenshot gallery
[group('browser')]
screenshots:
    ./bin/org-tools validate exec pnpm screenshots:generate

# Check selected modules (comma-separated)
[group('browser')]
screenshots-modules modules:
    ./bin/org-tools validate exec env ORG_TOOLS_SCREENSHOT_MODULES="$1" pnpm screenshots:verify:affected

# Check selected scenario IDs (comma-separated)
[group('browser')]
screenshots-ids ids:
    ./bin/org-tools validate exec env ORG_TOOLS_SCREENSHOT_IDS="$1" pnpm screenshots:verify:affected

# Compare two full gallery passes
[group('browser')]
gallery:
    ./bin/org-tools validate gallery

# Run OpenSpec through the telemetry-free wrapper
[group('project')]
spec +args:
    ./bin/org-tools run --no-deps pnpm spec -- "$@"

# Validate all specifications and active changes strictly
[group('project')]
spec-validate:
    ./bin/org-tools run --no-deps pnpm spec:validate

# Run the maintainer CLI on the host (start, archive, ship or resume)
[group('project')]
delivery +args:
    node scripts/agent-delivery.mjs "$@"

# Start the configured production image
[group('operations')]
up *args:
    ./bin/org-tools up "$@"

# Follow service logs
[group('operations')]
logs *args:
    ./bin/org-tools logs "$@"

# Stop the stack and keep its data
[group('operations')]
down:
    ./bin/org-tools down

# Apply pending migrations
[group('operations')]
migrate:
    ./bin/org-tools migrate

# Run interactive local administrator recovery
[group('operations')]
reset-super-admin-password:
    ./bin/org-tools reset-super-admin-password

# Start the supported raw Docker deployment
[group('operations')]
docker-run:
    ./bin/org-tools docker-run

alias env-init := init
alias fmt := format
alias test-unit := test
alias check := fast
alias dev-stop := down
alias start := up
