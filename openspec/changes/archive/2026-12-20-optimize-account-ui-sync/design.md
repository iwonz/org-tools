## Context

Repeated preferences currently reload a complete directory and rebuild visibility indexes even when neither documents nor permissions changed.

## Goals / Non-Goals

Return versioned preference reads and reconcile without transferring the directory on matches. Reuse bounded authorized projections and indexes on matching versions. Verify isolation, invalidation, peer updates and stale preference races.

## Decisions

The browser SHALL reconcile peer preferences with an account identifier and both revisions and fetch the full session on mismatch. Server preference reads and writes SHALL filter references against current access. Reuse SHALL be bounded by entries and estimated bytes, scoped to account, grants, role, document row and both revisions. Cached results SHALL be detached and immutable.

## Risks / Trade-offs

A restored document can reuse revision numbers. Include its database row generation in the server key, and keep explicit reset handling and stale read guards.
