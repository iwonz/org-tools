## ADDED Requirements

### Requirement: Lightweight preference reconciliation
The browser SHALL reconcile peer preferences with an account identifier and both revisions and fetch the full session on mismatch. Server preference reads and writes SHALL filter references against current access. Reuse SHALL be bounded by entries and estimated bytes, scoped to account, grants, role, document row and both revisions. Cached results SHALL be detached and immutable.

#### Scenario: Apply a peer update
- **WHEN** the account and both revisions match
- **THEN** only the authorized preferences and version metadata are transferred

#### Scenario: Reconcile a changed session
- **WHEN** either revision or the account differs
- **THEN** the browser checks the full session before applying the update

#### Scenario: Refresh after restore
- **WHEN** a restored row repeats previously cached revisions
- **THEN** the old projection cannot be reused for that row
