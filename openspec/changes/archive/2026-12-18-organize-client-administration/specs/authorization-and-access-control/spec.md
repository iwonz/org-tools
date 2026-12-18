## ADDED Requirements

### Requirement: One owner for Administration requests
A mounted Administration tab SHALL own one account-bound directory snapshot and at most one pending command. Failed edits SHALL keep editable input available. Command success and a subsequent refresh failure SHALL be distinguishable.

#### Scenario: Command rejected
- **WHEN** the server rejects a role or grant change
- **THEN** the form stays open for correction and the user sees an error

#### Scenario: Refresh fails after success
- **WHEN** a successful command is followed by a failed directory read
- **THEN** the client allows a read retry without resubmitting the command or losing its one-time result

#### Scenario: Tab replaced
- **WHEN** an earlier request resolves after its owner has been disposed
- **THEN** the result cannot repopulate the current directory or update its busy state
