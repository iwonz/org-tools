## ADDED Requirements

### Requirement: Local authenticator enrollment and recovery codes
The enrollment screen SHALL present a locally rendered QR code and a manual key for the same authenticator. The server SHALL issue eight random one-use codes after enrollment and only return plaintext at issuance. Replacing the list MUST require the current password and a fresh authenticator code. Only digests may persist locally, outside portable backups and audit payloads.

#### Scenario: Recover a sign-in
- **WHEN** an administrator submits a valid unused recovery code during a pending factor challenge
- **THEN** the server consumes it atomically, rotates the session and leaves the authenticator and administrator policy unchanged
- **AND** invalid or repeated codes are denied, rate limited and audited

#### Scenario: Replace recovery codes
- **WHEN** a confirmed administrator replaces the list or removes the factor
- **THEN** all previous recovery codes become unusable
- **AND** a recovery code alone cannot replace the list or modify policy
