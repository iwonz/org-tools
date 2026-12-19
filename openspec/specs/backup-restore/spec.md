# backup-restore Specification

## Purpose
Define encrypted complete Backup and atomic Restore across organization, identity, access, UI, and
audit data while excluding live authentication secrets.
## Requirements
### Requirement: Complete Backup is encrypted and reauthenticated
A Super Administrator SHALL re-enter their current password before the server
serializes organization, accounts, password hashes, roles, grants, policies, UI states, and portable audit events. The local installation journal SHALL be excluded.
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

### Requirement: Restore replaces data atomically with recovery protection
Before replacement, Restore SHALL obtain a maintenance lock and write a timestamped encrypted recovery
Backup of current restorable data to the configured external backup directory. It SHALL replace all
restorable tables in one transaction. Failure SHALL preserve current data and sessions; success SHALL
revoke every session and require login. Restore SHALL preserve the local journal and record its initiating account ID there in the replacement transaction.

#### Scenario: Restore a snapshot without the operator account
- **WHEN** a replacement removes the initiating account
- **THEN** the Restore event retains the original actor UUID without a dependency on the replacement directory
- **AND** imported audit events do not become installation journal entries

#### Scenario: Complete Restore
- **WHEN** candidate validation, recovery Backup, and transactional replacement all succeed
- **THEN** restored data becomes current and every existing session is unusable

#### Scenario: Fail during replacement
- **WHEN** recovery writing or any database replacement step fails
- **THEN** the original database remains current and no existing session is revoked

### Requirement: User exports remain distinct from Backup
Data Download and Editor Image Export SHALL require their independent permissions and SHALL operate
only on the account's authorized projection. They SHALL NOT include accounts, roles, policies,
password hashes, audit, or hidden organization values.

#### Scenario: Download permitted organization data
- **WHEN** an account with Data Download permission exports selected records
- **THEN** output retains existing format behavior using only values visible to that account

### Requirement: Backup preserves registration and external identity boundaries
Encrypted Backup SHALL include policies, provider configurations, identity links and pending registrations, excluding client secrets, tokens and in-flight login state. Restore SHALL validate references and disable restored providers pending configuration.

#### Scenario: Restore an installation with pending registrations
- **WHEN** a valid backup is restored
- **THEN** requests remain pending and each provider remains unavailable for sign-in until reconfigured, while previously set local passwords still work for active accounts

#### Scenario: Refuse role overrides
- **WHEN** a candidate embeds a role override in a pending request or a provider configuration
- **THEN** restore fails without modifying live state

### Requirement: Encrypted Backup preserves every linked method
Backup SHALL retain provider presets, administrator-assigned roles, password hashes and all identity links. Restore MUST validate link uniqueness, credential availability and references before replacing data.

#### Scenario: Restore linked identities
- **WHEN** a valid backup contains a profile with multiple identities
- **THEN** all links survive, the password remains usable and providers start disabled

#### Scenario: Invalid identity graph
- **WHEN** a link is duplicated, has no owner or references a missing provider
- **THEN** Restore rejects the entire candidate and preserves live accounts and sessions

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

### Requirement: Bounded Backup creation
Manual and pre-replacement Backup SHALL read portable history in batches of at most 256 records within the source transaction, validate each batch and enforce cumulative limits. The serializer SHALL process nested organization data incrementally. Both paths SHALL use the completed encrypted segments without concatenating a second archive.

#### Scenario: History spans multiple batches
- **WHEN** audit history spans batches, including rows with the same timestamp
- **THEN** the archive contains every portable row exactly once in timestamp and ID order
- **AND** the existing Restore reader accepts the completed artifact

#### Scenario: A late batch fails
- **WHEN** a later batch has an invalid actor or exceeds a cumulative limit
- **THEN** creation fails before producing a download or initiating replacement
