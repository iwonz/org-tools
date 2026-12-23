## MODIFIED Requirements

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
