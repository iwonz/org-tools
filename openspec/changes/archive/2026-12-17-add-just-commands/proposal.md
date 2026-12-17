## Why

Routine work currently requires knowing package scripts and Compose flags. Contributors need
short, discoverable commands for development, checks and builds.

## What Changes

- Add a root justfile for the existing Compose launcher, validation profiles and OpenSpec wrapper.
- Use just in contributor instructions and exercise the recipes in CI.
- Preserve the launcher and pinned toolbox as the underlying interface.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-tooling` provides a common command interface without a host package manager.

## Impact

This affects development tools, CI checks, tests and documentation. Existing Docker and Git
workflows remain available. There are no new application dependencies, data flows, API, schema,
export or compatibility changes. Installation upgrades are outside scope.
