## MODIFIED Requirements

### Requirement: Server sessions are opaque, bounded, and revocable
Authentication SHALL issue a cryptographically random 256-bit opaque token and persist only its
SHA-256 digest. Sessions and their browser cookies SHALL expire 31 days after issuance regardless
of activity and SHALL be revoked on deactivation, administrative reset, successful Restore, or an
explicit revoke action. Production cookies SHALL be Secure, HttpOnly, SameSite Strict, host-only,
and rooted at `/`.

#### Scenario: Resume a valid session
- **WHEN** a request presents a nonexpired session cookie less than 31 days after issuance
- **THEN** the server authenticates the associated active account without exposing the token to JavaScript

#### Scenario: Use a revoked session
- **WHEN** a request presents a revoked, expired, unknown, or deactivated-account session
- **THEN** no organization data is returned and the client enters Login

#### Scenario: Reach the fixed session lifetime
- **WHEN** 31 days have elapsed since a session was issued regardless of intervening activity
- **THEN** the server rejects the session and the browser cookie is no longer retained

#### Scenario: Extend a valid session during migration
- **WHEN** the forward migration encounters a non-revoked session whose idle and absolute expiration timestamps are still in the future
- **THEN** both expiration timestamps become 31 days after the session's original creation without changing its token or revocation state
