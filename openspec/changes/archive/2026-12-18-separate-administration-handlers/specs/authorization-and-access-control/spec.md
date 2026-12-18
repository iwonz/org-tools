## ADDED Requirements

### Requirement: One transaction boundary for Administration
Administration SHALL dispatch decoded commands to typed account, policy or enrollment handlers under the same authenticated transaction. The service SHALL write one audit record for the command itself and increment the security revision once per successful command. Distinct effects such as account activation MAY produce separate audit records.

#### Scenario: Record a command
- **WHEN** a handler creates an account or decides a registration
- **THEN** the audit uses the resulting account ID or review decision, excludes credentials and commits with the security marker

#### Scenario: Fail the command
- **WHEN** the session is invalid or a handler, audit insert or revision update fails
- **THEN** the entire command rolls back and no temporary password is returned
