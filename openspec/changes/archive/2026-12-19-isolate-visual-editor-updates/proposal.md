## Why

Canvas and position changes currently rebuild directory, membership, search and calendar indexes.

## What Changes

- Separate directory dependencies from document revisions and reuse identical manual search indexes.
- Test visual edits, invalidation, undo and the large View with no commit rebuilds.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `organization-editor` Separate visual changes from directory invalidation.

## Impact

Separate directory dependencies from document revisions and reuse identical manual search indexes. Test visual edits, invalidation, undo and the large View with no commit rebuilds.
