## Why

Successful creation should guarantee that the same release accepts the snapshot for recovery. A delegated operator could previously be assigned an installation transfer operation without an Administration surface.

## What Changes

Reserve complete transfers for Super Administrators. Validate both outgoing copies and upload binary Restore bodies. Bound compression and use batched inserts in one transaction.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `backup-restore` defines symmetric checks and binary transport.
- `authorization-and-access-control` reserves recovery operations.
- `authentication-and-sessions` defines the bounded Restore media type.

## Impact

BREAKING. Revoke only the two delegated operations in a forward migration. Current clients submit the encrypted file directly. Prior snapshots require their matching release. No new dependencies, remote storage, changes to filtered exports or automatic deployment.
