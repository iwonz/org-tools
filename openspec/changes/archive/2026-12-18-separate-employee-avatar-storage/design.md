## Context

An ordinary layout edit re-uploads and rewrites every embedded photo. A large roster spends most of the request budget on unrelated, unchanged fields.

## Goals / Non-Goals

Split avatar storage under the document lock. Reuse unchanged visible avatars on organization commands. Keep full embedded values for initial authorized reads and portable backups. Leave canvas images and other fields unchanged.

One forward migration. Use matching-schema backups. Existing full commands remain valid. No changes to visible content, roles, downloads or remote dependencies.

## Decisions

Use a deferred identity reference so email exchanges can reinsert identity rows. Read the document and avatar map in a single snapshot after acquiring the writer lock. Compare validated avatar maps in memory and batch only differences. Send optional retained IDs with null placeholders. Resolve against the same authorized projection and exact revisions, never a raw lookup. Recheck the returned projection before suppressing an unchanged value. An explicit null with no retained ID deletes the photo. Keep full commands available. Bound aggregate avatar growth to the existing request budget.

## Risks / Trade-offs

Snapshots, validation, business hashes and backups still materialize full content in memory. Existing installations need migration. A stale compact write must refresh its baseline before reusing photos. Verify projected omission and transactional failure.
