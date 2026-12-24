# hr-integrations Specification

## Purpose
Define installation-local employee source settings and operator controls.
## Requirements
### Requirement: Manage employee integrations
Only a Super Administrator SHALL list, create, edit and remove installation-local source profiles and inspect their history. Profiles SHALL start paused and store a bounded schedule.

#### Scenario: Save two sources
- **WHEN** two configuration profiles are saved
- **THEN** their sealed credentials and intervals are isolated and no secret is returned

#### Scenario: Protect state
- **WHEN** a request is invalid, stale, unauthorized or cancelled, or an audit write fails
- **THEN** no configuration change persists

#### Scenario: Transfer an organization
- **WHEN** a backup is restored
- **THEN** installation-bound connections and queued jobs are removed and secrets stay outside the transfer

### Requirement: Verify employee sources
A Super Administrator SHALL be able to check metadata on a saved source. Only a bounded diagnostic may be stored.

#### Scenario: Check metadata
- **WHEN** an approved endpoint responds with a valid schema
- **THEN** the panel reports the collection count without exposing source values or changing employees

#### Scenario: Fail closed
- **WHEN** the root is disallowed, the server redirects or the response is incomplete
- **THEN** the operation reports failure without applying any organization changes

### Requirement: Discover HR source capabilities
The server SHALL inspect actual metadata and report unsupported, directory or employment history capability independently of operator-selected configuration.

#### Scenario: Limited publication
- **WHEN** only identity and directory columns are exposed
- **THEN** no dismissal or leadership is inferred

#### Scenario: Incompatible schema
- **WHEN** an employee identity link is missing
- **THEN** the source cannot produce a snapshot

### Requirement: Normalize personnel data
The server SHALL join stable identities and reduce dated records per employment, retaining simultaneous jobs and explicit end status.

#### Scenario: Future and additional work
- **WHEN** one employment ends while another is active
- **THEN** the individual remains active and future events are deferred

#### Scenario: Ambiguous snapshot
- **WHEN** history or keys conflict
- **THEN** the reader aborts before any application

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

### Requirement: Apply lifecycle policies
Super Administrators SHALL choose automatic, reviewed or ignored actions for hires, transfers, returns and last-job terminations. Each transition SHALL be idempotent.

#### Scenario: Transfer under review
- **WHEN** a scheduled transfer requires review
- **THEN** the previous assignment checkpoint and values remain until a fresh confirmation

#### Scenario: End of an additional job
- **WHEN** another job remains active
- **THEN** the person stays active

#### Scenario: Uncertain history
- **WHEN** a previously accepted job disappears
- **THEN** the worker cannot infer dismissal

### Requirement: Opt in to system team synchronization
Only a Super Administrator SHALL enable structure writes by confirming a preview with the source-specific switch selected. The default SHALL preserve all Views.

#### Scenario: Transfer a member
- **WHEN** an opted-in source reports an accepted assignment change
- **THEN** only source-managed memberships and positions in the system View are reconciled

#### Scenario: Change leadership
- **WHEN** an accepted assignment explicitly identifies one leader
- **THEN** manager scope follows the updated canonical team without changing account roles

#### Scenario: Ambiguous tree
- **WHEN** a parent cycle, conflicting leaders or unresolved assignment prevents a safe projection
- **THEN** team changes are held for review without affecting other teams or suspensions
