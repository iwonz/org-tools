## MODIFIED Requirements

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
