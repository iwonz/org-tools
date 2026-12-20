## Why

A single text edit rebuilds and serializes the entire local state and transmits an entire View.

## What Changes

- Capture lightweight immutable change baselines and add typed View operations.
- Validate server patches and reconcile narrow acknowledgements.
- Check stale and malformed commands, permissions and large editor payloads.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `single-state-runtime` Typed element and Unit commands.

## Impact

Capture lightweight immutable change baselines and add typed View operations. Validate server patches and reconcile narrow acknowledgements. Check stale and malformed commands, permissions and large editor payloads.
