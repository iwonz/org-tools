## Context

Pending document and preference writes, stream callbacks and React lifetimes currently share many mutable references. The language selector sends a second write. Each tab polls PostgreSQL twice every three seconds.

## Goals / Non-Goals

Move synchronization into a testable coordinator with a single account UI write path. Use committed PostgreSQL wakeups for event delivery and reconcile after connections and interruptions.

A forward migration installs payload-free notification triggers. Backups continue to require matching schemas. Keep session checks, account filtering and the existing document and UI API shapes.

## Decisions

One coordinator per mounted store owns queue state, event IDs, conflict retries, stale-read guards and callbacks. React supplies lifecycle and presentation hooks. The language control flushes the same queue. Share a listener across streams per database pool. Serialize reads per stream and page committed rows through bounded queries. Use connection reconciliation and a periodic fallback to tolerate missed notifications. Never include marker payloads in PostgreSQL notifications.

## Risks / Trade-offs

The listener reserves one pool connection during active use. Destroy it on disconnection or last unsubscribe. Cancel stale reads on coordinator disposal. Confirm cross-tab and conflict behavior under artificial delays.
