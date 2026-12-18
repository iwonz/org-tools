## Why

Pending document and preference writes, stream callbacks and React lifetimes currently share many mutable references. The language selector sends a second write. Each tab polls PostgreSQL twice every three seconds.

## What Changes

Move synchronization into a testable coordinator with a single account UI write path. Use committed PostgreSQL wakeups for event delivery and reconcile after connections and interruptions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `single-state-runtime` Coordinate writes, reads, cancellation and locale selection.
- `postgresql-runtime` Share event wakeups and retain durable replay.

## Impact

A forward migration installs payload-free notification triggers. Backups continue to require matching schemas. Keep session checks, account filtering and the existing document and UI API shapes.
