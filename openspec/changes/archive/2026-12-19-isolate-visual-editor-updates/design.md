## Context

Canvas and position changes currently rebuild directory, membership, search and calendar indexes.

## Goals / Non-Goals

Separate directory dependencies from document revisions and reuse identical manual search indexes. Test visual edits, invalidation, undo and the large View with no commit rebuilds.

## Decisions

Visual-only changes SHALL update the persisted View without rebuilding the directory model. Changes to fields, employees, tags, hierarchy, assignments, filters or presentation settings affecting membership SHALL invalidate affected derived data.

## Risks / Trade-offs

Cache only inputs of the current authorized store. Reconcile the cache on reload, history, and deletion. Keep the full document revision for persistence.
