## Context

Comparing names and field options repeatedly initializes collation, and wide teams rescan positions for every member.

## Goals / Non-Goals

Reuse sort comparators and build per-Unit position indexes. Verify ordering and linear reads on wide teams.

## Decisions

Organization model construction SHALL reuse English numeric base collation and index positions once per manual Unit while retaining membership order and the first matching position.

## Risks / Trade-offs

Avoid sharing mutable derived data or changing tie order.
