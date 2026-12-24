## Why

An administrator needs to review matching decisions before a trusted directory can keep local cards up to date.

## What Changes

- Review mapping, matching and per-person changes before enabling repeatable reads.
- Persist stable person links, pause on configuration changes, and serialize scheduled writes with local organization edits.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `hr-integrations` — Review mapping, matching and per-person changes before enabling repeatable reads.

## Impact

Integration profiles, identity persistence, scheduler, import primitives, administration and documentation.
