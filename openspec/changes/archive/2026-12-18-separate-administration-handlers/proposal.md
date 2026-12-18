## Why

Administration currently combines decoding, directory reads, account and policy changes, and repeated audit and revision paths. A new command can omit an effect or duplicate it.

## What Changes

Keep authorization, reauthentication and the transaction in Administration. Isolate a strict decoder, read model, resource policies and account operations. Supply explicit results to a single audit and revision path.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authorization-and-access-control` One transaction boundary for Administration.

## Impact

No wire format, storage or permission changes. Preserve the existing deployment and all account projection boundaries.
