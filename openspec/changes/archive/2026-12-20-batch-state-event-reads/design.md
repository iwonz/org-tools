## Context

A single committed change wakes every connected stream and issues one database query per stream.

## Goals / Non-Goals

Batch session and durable marker reads while retaining cursor precision and authorization. Avoid idle output on unrelated notifications and preserve periodic heartbeats. Test fan-out at 10, 50 and 100 subscriptions, cancellation, paging and recovery.

## Decisions

The shared listener SHALL batch simultaneous reads in groups of up to 100 subscriptions per pool. Each subscription SHALL retain its cursor, validate its session and receive only ordered global or own-account markers. Cancellation, heartbeat, replay and recovery SHALL remain independent.

## Risks / Trade-offs

Batching couples read failures. Bound group size, close affected streams on a database failure and reconcile on reconnect. Use ordinals to distinguish tabs sharing one session.
