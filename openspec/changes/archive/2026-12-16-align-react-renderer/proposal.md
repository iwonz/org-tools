## Why

React DOM 19.3 and its types require matching React packages. Resolving only the renderer
can leave an incompatible UI runtime in the lockfile.

## What Changes

Align React, React DOM and both type packages and check their resolved versions together.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-tooling` — React and its renderer stay in sync.

## Impact

This update preserves application behavior, public APIs, storage, exports and privacy boundaries.
No new external services, browser requests or data migrations are in scope.
