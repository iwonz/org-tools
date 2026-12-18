## Why

Restoring an earlier snapshot replaces recent administrative history and loses the initiating account. Local recovery currently installs a permanent credential, contrary to the temporary password workflow.

## What Changes

Keep a separate append-only PostgreSQL journal for local administrative actions. Merge it into Audit with stable pagination. Generate a temporary password at the terminal and require its replacement at sign-in.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authentication-and-sessions` Clarify temporary operator recovery and rollback.
- `postgresql-runtime` Persist local administrative activity independently.
- `backup-restore` Preserve installation history and the restoring account.

## Impact

A forward migration retains existing administrative events. Backups continue to require a matching schema and exclude the local journal. No remote storage, retention job or change to ordinary password bounds.
