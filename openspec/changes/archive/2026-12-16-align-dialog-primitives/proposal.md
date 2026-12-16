## Why

A workspace override forces a focus provider with an older interface into newer dialogs. React
reports a missing context value when a user opens a dialog.

## What Changes

Resolve dialog, alert, select and popover together. Keep the shared focus and dismissal layers
compatible and check the existing interactive workflows in development and production.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-chrome` — Modal primitives share compatible focus context.

## Impact

This update preserves application behavior, public APIs, storage, exports and privacy boundaries.
No new external services, browser requests or data migrations are in scope.
