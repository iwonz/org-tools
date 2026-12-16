## Why

The Node 26 slim image contains npm but has no bundled Corepack or pnpm. Building the existing
toolbox and runtime therefore stops before dependencies can be installed.

## What Changes

Use the same Node 26 image for the build and runtime. Install the package manager declared in the
root manifest in the build stage and verify the resulting executable.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `container-delivery` — Container builds bootstrap the declared package manager.

## Impact

This update preserves application behavior, public APIs, storage, exports and privacy boundaries.
No new external services, browser requests or data migrations are in scope.
