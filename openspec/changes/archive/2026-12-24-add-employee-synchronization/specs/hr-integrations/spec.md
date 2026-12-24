## ADDED Requirements

### Requirement: Review employee synchronization
Only a Super Administrator SHALL map available fields to editable employee fields, set duplicate rules and confirm a fresh preview before scheduling.

#### Scenario: Changed inputs
- **WHEN** source data, mapping or local revisions change between preview and confirmation
- **THEN** the approval is rejected without writes

#### Scenario: Repeated synchronization
- **WHEN** a bound person changes name
- **THEN** the same UUID is used and unrelated values are preserved

### Requirement: Execute safe scheduled reads
The server SHALL serialize scheduled application, isolate conflicting rows and retain a bounded activity summary.

#### Scenario: Conflicting identity
- **WHEN** a local card already belongs to another source or the email conflicts
- **THEN** the card is withheld for review

#### Scenario: Pause or delete
- **WHEN** a source is paused or removed during a read
- **THEN** the old result cannot commit
