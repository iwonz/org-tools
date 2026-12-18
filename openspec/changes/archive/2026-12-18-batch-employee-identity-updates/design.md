## Context

Editing a layout currently sends one identity upsert for every Employee. Saving preferences reads two JSON documents solely to record their revisions.

## Goals / Non-Goals

Skip unchanged identities, batch changes and serialize account linking with document changes. Read revisions directly inside the UI event insert.

No data migration or public API change. Keep the existing PostgreSQL transaction, complete duplicate checks, privacy filters, and authorized UI projection. Document serialization and projection are outside this optimization.

## Decisions

After validating the candidate, compare maps of stable IDs and normalized emails under the document lock. Check affected old IDs for links, then remove those unlinked index entries before inserting changed and added rows together with paired arrays. This permits a swap without transient duplicate emails. Use the same document lock before account creation resolves an Employee. Use INSERT SELECT for preference event revisions.

## Risks / Trade-offs

Comparison takes linear time and memory. The unique constraint and restrictive foreign key remain safeguards. An exception rolls back the whole transaction. Account creation may wait for an in-flight edit.
