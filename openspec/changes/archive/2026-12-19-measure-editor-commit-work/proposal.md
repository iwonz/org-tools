## Why

Frame and typing samples stop before an edited element is saved. Large serialization, model rebuilds and history allocations can go unnoticed.

## What Changes

- Instrument derived work, snapshots and measured requests.
- Check deterministic budgets and record the initial browser baseline.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-tooling` Measure completed editor writes.

## Impact

Instrument derived work, snapshots and measured requests. Check deterministic budgets and record the initial browser baseline.
