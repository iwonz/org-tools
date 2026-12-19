## Context

Frame and typing samples stop before an edited element is saved. Large serialization, model rebuilds and history allocations can go unnoticed.

## Goals / Non-Goals

Instrument derived work, snapshots and measured requests. Check deterministic budgets and record the initial browser baseline.

## Decisions

The large Editor test SHALL record numeric commit preparation and response times, request bytes, full model rebuilds and history snapshot counts alongside existing samples. Deterministic bounds SHALL apply independently of runner speed.

Seed the targeted command regression directly through the API. Starting a live editor can trigger an independent layout save before the revision assertions.

## Risks / Trade-offs

Timing is diagnostic until calibrated. Keep data local to synthetic tests and avoid per-keystroke instrumentation.
