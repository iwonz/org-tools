## Why

Contributors following current specifications still encounter instructions for discontinued transfer workflows. Those instructions contradict the supported authenticated server and recovery boundary.

## What Changes

Align identity, editing, localization and validation scenarios with current creation, editing and recovery paths. Cover stale positive requirements with a focused contract regression test.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authentication-and-sessions` limits ordinary linked identity operations to supported edits and deletion.
- `employee-model` distinguishes creation from restored identity.
- `organization-views` defines the canonical team assignment workflow.
- `organization-editor` lists supported geometry actions.
- `interface-localization` targets current surfaces.
- `project-tooling` checks current validation and transfer terminology.

## Impact

Only current specifications, documentation and contract tests change. Existing archives, user behavior, storage, privacy boundaries, exports, dependencies and API compatibility stay intact.
