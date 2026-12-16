## Why

The React observer binding requires MobX 7. The stores still use the older annotation names.

## What Changes

Update the binding and its peer together. Preserve reference and shallow observation in UI stores.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-tooling` — Observable stores share one compatible runtime.

## Impact

This update preserves application behavior, public APIs, storage, exports and privacy boundaries.
No new external services, browser requests or data migrations are in scope.
