## Context

Manual key entry is error prone and the loss of a configured device currently requires terminal access. Administrators need a local enrollment QR code and single-use alternatives for the second sign-in step.

## Goals / Non-Goals

Update the identity module, sign-in forms, audit labels, six catalogs and deployment-local PostgreSQL tables. Bundle a QR renderer. Preserve the existing policy, operator recovery, backups and primary sign-in paths.

## Decisions

Render the time-based enrollment URI in the browser alongside the manual key. Use a short account label and the deployment host. After confirmation offer eight independently random 128-bit recovery codes once. Store only account-bound digests, with a foreign key to the factor. Generate a replacement set only with the current password and fresh authenticator code. A restricted session may spend one code instead of a time-based code using the existing lock, rate limit, transaction and session rotation. A recovery code cannot change policy or generate more codes.

## Risks / Trade-offs

A lost response means codes must be replaced. Provide a one-time display with explicit acknowledgement and show only availability later. Preserve local operator recovery for a permanently lost device. Never record the setup or recovery screen in traces.
