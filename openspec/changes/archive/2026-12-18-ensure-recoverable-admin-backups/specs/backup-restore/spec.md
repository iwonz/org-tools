## MODIFIED Requirements

### Requirement: Complete Backup is encrypted and reauthenticated
A Super Administrator SHALL re-enter their current password before the server
serializes organization, accounts, password hashes, roles, grants, policies, UI states, and audit.
Sessions, CSRF values, setup token, and rate-limit state SHALL be excluded. The compressed payload
SHALL be encrypted with AES-256-GCM using a per-backup Argon2id passphrase key and an authenticated
current-format header.

#### Scenario: Create a valid Backup
- **WHEN** a Super Administrator supplies their current password and a compliant Backup passphrase
- **THEN** the server returns one encrypted artifact without persisting the passphrase or plaintext payload

#### Scenario: Fail reauthentication
- **WHEN** the current account password is incorrect
- **THEN** no Backup is produced and the attempt is audited without secret values

### Requirement: Restore validates a detached complete candidate
A Super Administrator SHALL reauthenticate and provide the Backup passphrase. The server
SHALL authenticate, decrypt, decompress, and strictly parse the complete candidate outside live
state, validate every reference and at least one active Super Administrator, and reject obsolete or
unknown formats without changing current data.

#### Scenario: Reject a modified Backup
- **WHEN** any authenticated header or ciphertext byte has changed
- **THEN** Restore reports a bounded error and leaves database and sessions unchanged

#### Scenario: Reject an unsafe candidate
- **WHEN** a decrypted candidate has an invalid graph or no active Super Administrator
- **THEN** Restore is rejected before maintenance lock or replacement

## ADDED Requirements

### Requirement: Both backup paths enforce restore limits
Both manual and pre-replacement Backup SHALL validate the graph and enforce identical table, plaintext and encrypted file bounds to Restore. The server SHALL compress incrementally and batch inserts in the replacement transaction. The Restore upload SHALL carry raw file bytes and bounded JSON credentials in the body.

#### Scenario: Excessive audit history or payload
- **WHEN** the graph or either byte limit fails during creation
- **THEN** no artifact or success event is produced and a failed pre-replacement copy leaves data and sessions intact

#### Scenario: Refuse a delegated operation
- **WHEN** an Employee retains a stale grant after an upgrade
- **THEN** both Backup and Restore are unavailable regardless of that grant

#### Scenario: Reject an incomplete binary upload
- **WHEN** a Restore request has malformed framing or exceeds its declared length
- **THEN** the server rejects the request before touching any live data
