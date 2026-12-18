## Context

Successful creation should guarantee that the same release accepts the snapshot for recovery. A delegated operator could previously be assigned an installation transfer operation without an Administration surface.

## Goals / Non-Goals

Reserve complete transfers for Super Administrators. Validate both outgoing copies and upload binary Restore bodies. Bound compression and use batched inserts in one transaction.

BREAKING. Revoke only the two delegated operations in a forward migration. Current clients submit the encrypted file directly. Prior snapshots require their matching release. No new dependencies, remote storage, changes to filtered exports or automatic deployment.

## Decisions

Use an authenticated same-origin request with a bounded body prefix and strict JSON credentials, followed by encrypted bytes. Preserve the archive format and verify data before replacement. Apply existing graph checks before reporting success and count plaintext and ciphertext bytes while producing the archive. Keep a detached graph for validation. Batch parameterized inserts while holding the existing exclusive transaction lock. Remove invalid grants and invalidate affected sessions atomically.

## Risks / Trade-offs

Snapshot rows still require memory. Stop when a bound is exceeded, retain all audit records, and require operators to resolve capacity before replacement. Validate migration, role and request behavior, round trips and rejection with synthetic data.
