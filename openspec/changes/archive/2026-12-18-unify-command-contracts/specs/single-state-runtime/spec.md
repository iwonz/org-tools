## ADDED Requirements

### Requirement: Shared command and navigation contracts
The browser and server SHALL use shared types for Administration, registration management, organization edits and output authorization. The server SHALL validate unknown request bodies before applying commands. The shell and account UI projection SHALL derive eligible tabs in the same order from current effective access.

#### Scenario: Commit an organization edit
- **WHEN** an edit includes both revisions and an optional canonical business hash
- **THEN** the server validates its envelope and on success returns the authorized projection, updated access and both revisions

#### Scenario: Reject an invalid envelope
- **WHEN** a command is unknown, extends a closed shape or carries an invalid revision or hash
- **THEN** decoding rejects it before any product mutation

#### Scenario: Authorize an output
- **WHEN** an authenticated client requests Download or Image export
- **THEN** it submits only the operation discriminator with the CSRF header and requires a successful authorization response

#### Scenario: Lose navigation access
- **WHEN** a tab is no longer available in effective access
- **THEN** the server and shell use the same first available fallback when one exists
