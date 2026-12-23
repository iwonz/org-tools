## MODIFIED Requirements

### Requirement: Review employee JSON before saving

The application SHALL allow a Super Administrator to load a bounded local JSON array of objects, choose a source key for every editable built-in or existing custom field, ignore unrelated keys and review each source row below the mapping. A target MUST NOT receive two source keys. Imported records SHALL follow the existing field and catalog constraints.

#### Scenario: Read a source
- **WHEN** a user pastes JSON or chooses a local file
- **THEN** the dialog lists all built-in and configured fields including required indicators, read-only calculated fields, sample values and keys found only in later rows
- **AND** suggestions use known keys and unambiguous custom names, with at most one assignment per source and destination
- **AND** malformed, empty, non-object or oversized input shows a local error and cannot be submitted

#### Scenario: Detect duplicates
- **WHEN** a field mapping or duplicate rule changes
- **THEN** the preview recalculates matches against the directory and earlier eligible rows using the selected preset or per-import rule
- **AND** invalid rows and duplicates show the reason, cannot be selected and do not reserve keys for later rows

#### Scenario: Select employees
- **WHEN** a user selects or clears individual rows or all eligible rows across pages
- **THEN** the preview and counts distinguish selected, excluded, duplicate and invalid rows before confirmation
- **AND** an empty selection cannot be submitted and cancelling discards the draft

#### Scenario: Update an existing employee
- **WHEN** a user explicitly enables updates and the selected criteria resolve to one employee
- **THEN** the preview identifies the employee and shows old and new values for every change
- **AND** only mapped, nonempty values may change, preserving the UUID, existing email identity, account and team assignments
- **AND** unchanged rows, ambiguous matches and subsequent rows targeting the same employee cannot be selected

#### Scenario: Build a rule
- **WHEN** an administrator chooses a preset or combines conditions on built-in and custom fields
- **THEN** all fields in an AND group must match the same card and any OR group may match
- **AND** incomplete groups cannot match, false and zero remain comparable and rows without a complete group are skipped
- **AND** the preview explains matches and conflicts and closing the dialog discards the rule

#### Scenario: Enforce independent uniqueness constraints
- **WHEN** a chosen rule excludes a card with the same nonempty email or normalized identity
- **THEN** the row is skipped with an explanation and cannot update that card
- **AND** the standard preset retains email and identity matching
