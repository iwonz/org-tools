## Why

Repeated preferences currently reload a complete directory and rebuild visibility indexes even when neither documents nor permissions changed.

## What Changes

- Return versioned preference reads and reconcile without transferring the directory on matches.
- Reuse bounded authorized projections and indexes on matching versions.
- Verify isolation, invalidation, peer updates and stale preference races.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `single-state-runtime` Lightweight preference reconciliation.

## Impact

Return versioned preference reads and reconcile without transferring the directory on matches. Reuse bounded authorized projections and indexes on matching versions. Verify isolation, invalidation, peer updates and stale preference races.
