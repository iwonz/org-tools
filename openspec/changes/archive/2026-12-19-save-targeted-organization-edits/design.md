## Context

An edit to one existing record currently serializes the whole authorized document. Moving a single Unit also loads unrelated Employees and avatars into the application process.

## Goals / Non-Goals

Add exact-revision commands and compact results alongside the existing document API. Keep PostgreSQL as the only store. Retain whole-document processing for structural edits and permission-sensitive projections.

## Decisions

Identify single-record replacements by stable collection, index and ID. Expand only against the authenticated projection, apply the existing parser, projection merge and authorization rules and return a compact authorized row only when no other projected data changed. Use a single JSONB path update when the final stored change is confined to one row. For a Super Administrator moving one Unit, validate the fixed scalar shape, recheck role and session under the document lock, match both revisions and stable IDs and update only coordinates and timestamps in SQL. Commit events and audit in the same transaction. The client overlays compact results on its original authorized baseline.

## Risks / Trade-offs

JSONB may still rewrite a database value internally. The bounded fast path must not alter relationships, grant access, or reuse a stale baseline. Use full commands when structure or more than one record changes. Measure representative command bytes and assert which queries execute.
