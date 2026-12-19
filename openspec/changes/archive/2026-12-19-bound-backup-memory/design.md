## Context

Large backups currently retain every portable audit event, stringify the entire organization including photos and copy the encrypted archive for delivery. These copies coincide with a detached candidate during Restore.

## Goals / Non-Goals

Keep the version 1 file, current byte and row limits, authorization, detached Restore validation and atomic replacement. Bound transient memory in manual and pre-replacement Backup without external storage of plaintext.

## Decisions

Read audit events with a transaction-local, forward-only PostgreSQL cursor in batches of 256 ordered by timestamp and ID. Check cumulative bounds and validate every batch against the account directory with the Restore rules. Serialize nested organization data incrementally in UTF-8 chunks through gzip and authenticated encryption. Keep the final encrypted segments until validation and the authenticated header are complete. Serve those segments with backpressure or pass them to the exclusive recovery writer before replacement. Use the existing repeatable-read snapshot for manual Backup and exclusive maintenance transaction for recovery.

## Risks / Trade-offs

A manual snapshot stays open through compression. The organization graph, other validated tables, a single scalar and the encrypted segments still require memory. Abort the transaction on cursor, size or validation errors and test exact UTF-8 limits and cross-page failures.
