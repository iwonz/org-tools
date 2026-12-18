## MODIFIED Requirements

### Requirement: Audit events are complete and secret-safe
The server SHALL append audit events for authentication outcomes, denied access, organization
commands, security changes, Backup, Restore, and recovery with actor, time, action, target
identifiers, result, and correlation ID.
Passwords, hashes, cookies, session tokens, CSRF values, setup tokens, hidden field values, and Backup
passphrases MUST NOT be recorded.
An installation-local append-only journal SHALL preserve administrative account, access, provider, registration policy and review, Backup, Restore and operator recovery events across replacement. The application SHALL have no update or deletion privileges on this journal.

#### Scenario: Browse retained activity
- **WHEN** a Super Administrator filters or pages through local and restored history
- **THEN** a shared event ID appears once with the local actor ID and the same timestamp and ID ordering as other events

#### Scenario: Audit a denied command
- **WHEN** an authenticated account submits a known command without effective access
- **THEN** the denial is recorded without the protected data or request secrets
