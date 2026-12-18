## ADDED Requirements

### Requirement: Independent organization validation
The server SHALL validate an organization graph without constructing editor or Download preferences. Combined state parsing SHALL validate the same graph and then the supplied account UI references. Browser output actions SHALL be separate from parsing.

#### Scenario: Validate a document
- **WHEN** a server command or Backup supplies only a document
- **THEN** all graph invariants including live filter references are checked without UI state

#### Scenario: Validate combined state
- **WHEN** valid data is paired with preferences referencing another View
- **THEN** combined parsing rejects the invalid references without changing either input

#### Scenario: Handle a projection
- **WHEN** a projected document omits distinguishing Employee data
- **THEN** only projection-specific exceptions apply and complete-document validation remains strict
