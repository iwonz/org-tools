## Why

Large backups currently retain every portable audit event, stringify the entire organization including photos and copy the encrypted archive for delivery. These copies coincide with a detached candidate during Restore.

## What Changes

- Read portable audit history in bounded ordered batches and reuse validation for both Backup paths.
- Stream nested organization JSON and reuse completed ciphertext segments for download and recovery.
- Verify multi-batch snapshots, invalid rows, byte limits, Unicode, round trips and transactional Restore. Document the remaining memory costs.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `backup-restore` Bounded Backup creation.

## Impact

Keep the version 1 file, current byte and row limits, authorization, detached Restore validation and atomic replacement. Bound transient memory in manual and pre-replacement Backup without external storage of plaintext.
