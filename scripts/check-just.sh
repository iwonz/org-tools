#!/bin/sh
# Exercise the real parser and argument forwarding without a working installation.
set -eu
just --fmt --check
workspace=$(mktemp -d)
trap 'rm -rf "$workspace"' EXIT
cp justfile "$workspace/"
cd "$workspace"
mkdir bin
cat >bin/org-tools <<'SH'
#!/bin/sh
printf '<%s>' "$@"
exit "${LAUNCH_STATUS:-0}"
SH
chmod +x bin/org-tools

expect() {
  expected=$1
  shift
  actual=$(just "$@")
  if [ "$actual" != "$expected" ]; then
    echo "Unexpected dispatch for $1: $actual" >&2
    exit 1
  fi
}

just | grep -q 'typecheck'
test ! -e .env
expect '<validate><exec><env><ORG_TOOLS_TEST_1C=isolated><pnpm><test:unit><scripts/onec/database>' test-1c-postgres
expect '<simulator>' dev-1c
expect '<probe>' probe-1c
expect '<run><--no-deps><pnpm><test:unit><onec>' test-1c
expect '<run><--no-deps><pnpm><test:unit><scripts/onec>' test-1c-integration
expect '<env><init>' init
expect '<dev><-d>' dev -d
for task in format lint typecheck build; do
  expect "<run><--no-deps><pnpm><$task>" "$task"
done
expect '<run><--no-deps><pnpm><test:unit>' test
expect '<run><--no-deps><pnpm><security:audit>' audit
expect '<run><--no-deps><pnpm><spec><--><list><--json>' spec list --json
expect '<run><--no-deps><node><scripts/module-tools.mjs><modules>' modules
expect '<run><--no-deps><node><scripts/module-tools.mjs><context><editor>' context editor
expect '<run><--no-deps><node><scripts/module-tools.mjs><test-module><editor>' test-module editor
expect '<run><--no-deps><node><scripts/module-tools.mjs><complexity>' complexity
expect '<run><--no-deps><pnpm><test:unit><scripts/current-contracts.test.mjs><scripts/module-map.test.mjs>' spec-consistency
expect '<run><--no-deps><pnpm><typecheck><run><--no-deps><pnpm><test:unit><admin-service><auth-crypto><authorized-projection><organization-repository><state.test>' contracts
expect '<run><--no-deps><pnpm><validation:plan><--path><a.ts>' impact --path a.ts
expect '<validate><fast>' fast
expect '<validate><changed><--base><origin/main>' changed --base origin/main
expect '<validate><full>' full
expect '<validate><gallery>' gallery
expect '<validate><exec><pnpm><screenshots:generate>' screenshots
expect '<validate><exec><env><ORG_TOOLS_SCREENSHOT_MODULES=editor,employees><pnpm><screenshots:verify:affected>' screenshots-modules editor,employees

filter='two words|$(echo expanded) *'
expect "<validate><exec><pnpm><test:browser><--grep><$filter>" test-browser --grep "$filter"
if LAUNCH_STATUS=1 just lint >/dev/null 2>&1; then
  echo "A failing check must fail the recipe." >&2
  exit 1
fi
echo "Just recipes passed."
