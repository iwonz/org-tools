## Why

The Editor tab combines row measurement and search, spatial queries, clipboard subscriptions and selection handlers in a single large component. A gesture change forces readers to navigate unrelated rendering decisions.

## What Changes

- Separate measured display data and spatial queries with explicit inputs and derived return types.
- Separate row interactions and keyboard clipboard lifetime and retain the feature entry boundary.
- Test scene selection invariants and run Editor regression and visual checks.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `organization-editor` Editor queries and input lifetimes have distinct owners.

## Impact

Keep the tab as the integration point for store access, viewport state and UI composition. Move derived queries and input lifetimes into the existing Editor feature. Preserve document, DOM, PNG and authorization behavior.
