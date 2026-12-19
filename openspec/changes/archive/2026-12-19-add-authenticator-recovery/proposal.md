## Why

Manual key entry is error prone and the loss of a configured device currently requires terminal access. Administrators need a local enrollment QR code and single-use alternatives for the second sign-in step.

## What Changes

- Add checked storage, single-use verification, regeneration and audited recovery in the identity transaction.
- Render the QR code, manual key, one-time recovery list and alternative sign-in form in all six languages.
- Verify enrollment, replacement, consumption and replay handling on disposable data and document recovery.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authentication-and-sessions` Local authenticator enrollment and recovery codes.

## Impact

Update the identity module, sign-in forms, audit labels, six catalogs and deployment-local PostgreSQL tables. Bundle a QR renderer. Preserve the existing policy, operator recovery, backups and primary sign-in paths.
