## Why

Agents can currently stop after pushing a change, leaving a release PR, checks and package
publication unfinished. Maintainers need one predictable delivery path with verifiable results.

## What Changes

- Start on a clean synchronized main and isolate every change on its own branch.
- Require the full OpenSpec cycle for architecture, specification and behavior changes.
  Allow a narrow documentation exception with the same validation and release obligations.
- Automate integration, guarded Release Please merge, and verification of the GitHub Release
  and public multi-platform package for the same commit.
- Make the delayed UI regression wait for the arrow selection write before sending a peer update.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-tooling` requires agents to follow the entire delivery cycle and report failures.
- `container-delivery` ties source and image verification to the released revision.

## Impact

Maintainer tooling, GitHub Actions checks, tests and contributor guidance change together. No application
traffic, runtime dependency, persistence, API, backup, export or compatibility changes are needed.
Self-hosted installations remain under operator control. Credentials stay in the host CLI and
scoped workflow jobs.
