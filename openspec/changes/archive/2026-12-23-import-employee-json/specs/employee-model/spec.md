## ADDED Requirements

### Requirement: Review employee JSON before saving

The application SHALL allow a Super Administrator to load a bounded local JSON array of objects, map its top-level keys to editable built-in or existing custom fields, ignore keys and review each source row below the mapping. A target MUST NOT receive two source keys. Imported records SHALL follow the existing field and catalog constraints.

#### Scenario: Read a source
- **WHEN** a user pastes JSON or chooses a local file
- **THEN** the dialog includes keys found only in later rows and suggests matches for known fields
- **AND** malformed, empty, non-object or oversized input shows a local error and cannot be submitted

#### Scenario: Detect duplicates
- **WHEN** a field mapping or duplicate rule changes
- **THEN** the preview checks the normalized identity tuple and nonempty email, plus any enabled phone and username checks, against the directory and earlier eligible rows
- **AND** invalid rows and duplicates show the reason, cannot be selected and do not reserve keys for later rows

#### Scenario: Select employees
- **WHEN** a user selects or clears individual rows or all eligible rows across pages
- **THEN** the preview and counts distinguish selected, excluded, duplicate and invalid rows before confirmation
- **AND** an empty selection cannot be submitted and cancelling discards the draft

#### Scenario: Update an existing employee
- **WHEN** a user explicitly enables updates and the enabled keys resolve to one employee
- **THEN** the preview identifies the employee and shows old and new values for every change
- **AND** only mapped, nonempty values may change, preserving the UUID, existing email identity, account and team assignments
- **AND** unchanged rows, ambiguous matches and subsequent rows targeting the same employee cannot be selected
