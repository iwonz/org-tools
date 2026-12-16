## Why

A delayed account UI refresh can replace an Editor document during a new arrow commit. The
updated document reaches PostgreSQL but disappears from the current tab. Docker Hub authentication
and rate limits can also stop validation before the browser starts.

## What Changes

- Protect local edits, selection and history against stale UI reads and overlapping write responses.
- Exercise delayed synchronization and the normal anchored arrow workflow in Chromium.
- Use the built-in Dockerfile frontend and explicit public image sources outside Docker Hub.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `single-state-runtime` keeps UI synchronization separate from organization edits.
- `container-delivery` removes Docker Hub login and pull requirements from the build and test paths.

## Impact

The change covers the browser state controller, browser tests, Docker inputs, CI and documentation.
Build tools pull public images without exposing application data or requiring new secrets.
No database, authorization, API, export or image tag changes are intended. Existing performance
thresholds and failure checks remain in force.
