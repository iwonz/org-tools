## Why

A saved source needs a controlled way to verify OData publication before reading employees.

## What Changes

- Probe allowed 1C roots from Administration and report a bounded schema summary.
- Permit only read-only requests to explicitly configured HR sources, with separate simulated development targets.
- Reject failed, incomplete, oversized or redirected responses.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `hr-integrations` — Probe allowed 1C roots from Administration and report a bounded schema summary.

- `privacy-safety` — Allow narrowly scoped inbound HR reads.

## Impact

Narrow exception in privacy-safety, agent rules and deployment configuration. Scheduling and employee writes remain paused. No backup or export schema changes.
