## Why

A single committed change wakes every connected stream and issues one database query per stream.

## What Changes

- Batch session and durable marker reads while retaining cursor precision and authorization.
- Avoid idle output on unrelated notifications and preserve periodic heartbeats.
- Test fan-out at 10, 50 and 100 subscriptions, cancellation, paging and recovery.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `postgresql-runtime` Bounded event fan-out.

## Impact

Batch session and durable marker reads while retaining cursor precision and authorization. Avoid idle output on unrelated notifications and preserve periodic heartbeats. Test fan-out at 10, 50 and 100 subscriptions, cancellation, paging and recovery.
