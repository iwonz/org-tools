## Context

Two complete scene copies per change retain thousands of unrelated rows during ordinary edits.

## Goals / Non-Goals

Implement row deltas and symmetric replay. Test memory bounds, history branching and structural round trips.

## Decisions

Stable-order edits SHALL retain only changed records and their inverse values. Undo and redo SHALL preserve selection cleanup, redraw and persistence semantics, merge keys and the 100-entry limit. Structural changes MAY use complete snapshots.

## Risks / Trade-offs

Use replace-on-write rows and defensive copies of retained changes. Preserve full snapshot fallback for reorders, additions, deletions, settings and merged operations.
