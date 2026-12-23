# state-transfer Specification

## Purpose
Define the Super Administrator workflow for selected employee JSON imports, distinguish
encrypted Backup/Restore from permission-filtered outputs and exclude legacy State transfers.
## Requirements
### Requirement: Legacy State and Employee transfer surfaces are absent
The shell, routes, parsers, fixtures, messages, tests, and current documentation SHALL NOT expose
complete State Import/Export or use employee JSON to restore application state. Complete application recovery SHALL use
encrypted authorized Backup/Restore, while Data Download and Editor exports SHALL remain separate
permission-filtered outputs that never imply a complete recoverable state.

#### Scenario: Inspect global transfer actions
- **WHEN** an authenticated user opens the shell and Administration surfaces
- **THEN** only actions allowed by current Backup, Restore, Data Download, and Editor export permissions are available and no legacy transfer action appears

#### Scenario: Submit a legacy State file
- **WHEN** a caller uploads legacy State JSON to any supported route
- **THEN** it is rejected without parsing it as Backup or changing organization data

### Requirement: Atomic employee import
Only a Super Administrator SHALL be allowed to submit a batch of selected mapped employee values. The server SHALL validate the rule and re-evaluate the entire selection against the current schema and directory, generate fresh UUIDs for new employees and persist a single revision with an audit record. The source file, unmapped properties and excluded rows SHALL remain local.

#### Scenario: Confirm a batch
- **WHEN** the selected rows pass server checks with current organization and security revisions
- **THEN** the server applies exactly those creations and requested updates and records the actor and operations without source values
- **AND** unselected employees, accounts and manual assignments remain unchanged

#### Scenario: Reject an unsafe batch
- **WHEN** a caller lacks permission, a revision is stale, any row is invalid or duplicated, or persistence fails
- **THEN** no part of the batch is persisted

#### Scenario: Validate a compound rule
- **WHEN** a caller supplies a malformed, empty or oversized rule or references an unknown, calculated or photo field
- **THEN** the server rejects the batch without changing the organization
- **AND** an explicit rule cannot direct an update to a card that only matches a uniqueness constraint
