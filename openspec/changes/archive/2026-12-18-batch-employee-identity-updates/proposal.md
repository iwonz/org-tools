## Why

Editing a layout currently sends one identity upsert for every Employee. Saving preferences reads two JSON documents solely to record their revisions.

## What Changes

Skip unchanged identities, batch changes and serialize account linking with document changes. Read revisions directly inside the UI event insert.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `postgresql-runtime` Limit identity synchronization work and UI event reads.

## Impact

No data migration or public API change. Keep the existing PostgreSQL transaction, complete duplicate checks, privacy filters, and authorized UI projection. Document serialization and projection are outside this optimization.
