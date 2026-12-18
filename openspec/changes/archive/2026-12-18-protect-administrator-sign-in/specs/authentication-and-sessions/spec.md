## MODIFIED Requirements

### Requirement: Password lifecycle uses bounded Argon2id credentials
Account passwords SHALL contain 8 through 128 Unicode code points and SHALL be stored with a unique salt
using Argon2id at 64 MiB memory, three iterations, and parallelism one. Encoded parameters SHALL be
retained and upgraded after a successful login when policy increases. New passwords SHALL also be checked against a local list of common values. A new list entry MUST NOT prevent sign-in with an existing password. Temporary passwords SHALL
require replacement before the product is available. Login errors SHALL NOT distinguish unknown
accounts from incorrect passwords.

#### Scenario: Use a temporary password
- **WHEN** a newly created or reset account signs in with its temporary password
- **THEN** only the password-change workflow is available until a compliant password different from the temporary password is stored

#### Scenario: Reject an invalid password
- **WHEN** setup, signup, initial password creation, reset, or password change receives a password outside the length bounds
- **THEN** no credential or session changes and a localized validation error is returned

#### Scenario: Use the minimum password length
- **WHEN** a user chooses an unlisted password of exactly eight Unicode code points during setup, signup, initial password creation or password change
- **THEN** the password meets the length requirement and can be used for sign-in and current-password confirmation

#### Scenario: Keep the backup passphrase independent
- **WHEN** an administrator confirms a backup or restore with a valid eight-character account password
- **THEN** the account password meets the length requirement and the separate encryption passphrase still requires 15 through 128 Unicode code points

### Requirement: Server sessions are opaque, bounded, and revocable
Authentication SHALL issue a cryptographically random 256-bit opaque token and persist only its
SHA-256 digest. Sessions and their browser cookies SHALL expire after the configured fixed lifetime of 1 to 31 days (default 31), regardless
of activity. After a successful authenticated request, the server SHALL reissue an already-present
cookie for no longer than the session's remaining fixed lifetime. Sessions SHALL be revoked on
deactivation, administrative reset, successful Restore, or an explicit revoke action. Production
cookies SHALL be Secure, HttpOnly, SameSite Strict, host-only, and rooted at `/`.

#### Scenario: Resume a valid session
- **WHEN** a request presents a nonexpired session cookie within the configured lifetime at issuance
- **THEN** the server authenticates the associated active account without exposing the token to JavaScript

#### Scenario: Use a revoked session
- **WHEN** a request presents a revoked, expired, unknown, or deactivated-account session
- **THEN** no organization data is returned and the client enters Login

#### Scenario: Reach the fixed session lifetime
- **WHEN** the configured lifetime has elapsed since a session was issued regardless of intervening activity
- **THEN** the server rejects the session and the browser cookie is no longer retained

#### Scenario: Extend a valid session during migration
- **WHEN** the forward migration encounters a non-revoked session whose idle and absolute expiration timestamps are still in the future
- **THEN** both expiration timestamps become 31 days after the session's original creation without changing its token or revocation state

#### Scenario: Align an existing browser cookie after migration
- **WHEN** a valid cookie issued before deployment authenticates a request for a migrated session
- **THEN** the response retains the same opaque token for only the remaining time until that session's fixed expiration

#### Scenario: Sign out after cookie alignment
- **WHEN** an authenticated account signs out after its cookie has been staged for renewal
- **THEN** the response clears the cookie instead of retaining it

### Requirement: Interactive OIDC sign-in verifies the external identity
The server SHALL use a browser-bound one-use authorization code flow with S256 PKCE, state, nonce, issuer-specific redirect, signature, issuer, audience, expiry and verified email checks. It MUST use the provider and subject as identity and SHALL preserve disabled accounts. Provider-only users SHALL have no local password access.

#### Scenario: Repeat login
- **WHEN** a known external subject authenticates with matching email
- **THEN** the server applies the same administrator factor requirement as a password login and issues a local session only after all required checks, without duplicate provisioning

#### Scenario: Invalid or cancelled exchange
- **WHEN** a user cancels or a response is invalid, stale, replayed or for an existing unrelated account
- **THEN** no session, identity or Employee is created

## ADDED Requirements

### Requirement: Opt-in second factor for Super Administrators
The installation SHALL default to no extra sign-in step. Only an active Super Administrator with a confirmed authenticator, the current password and a fresh code SHALL be able to enable or disable the global administrator requirement. While enabled, both password and federated administrator sign-ins MUST complete a short-lived, rate-limited second step before any product access. Secrets MUST stay encrypted locally and out of backups and audit.

#### Scenario: Enroll before enforcement
- **WHEN** a Super Administrator confirms the setup key with an authenticator code
- **THEN** registration succeeds for that account and the global requirement stays unchanged

#### Scenario: Require a second factor
- **WHEN** the enrolled owner enables the requirement
- **THEN** other administrator sessions are revoked and future administrator sign-ins require a valid code or first-time enrollment with password confirmation

#### Scenario: Reject a reused or invalid code
- **WHEN** the code is wrong, repeated, expired or submitted after cancellation
- **THEN** no authenticated access is granted and the attempt is bounded and audited

#### Scenario: Complete a challenge
- **WHEN** a fresh code succeeds during a valid challenge
- **THEN** the server revokes the restricted session and issues a new opaque token, preserving any forced password change

#### Scenario: Recover a lost device
- **WHEN** local recovery completes
- **THEN** only the selected account loses its authenticator, the global requirement stays in place and setup is available on the next sign-in

### Requirement: Rotate local credential encryption
A deployment SHALL support an independent sealing key for provider credentials and authenticator seeds. Migration MUST roll back if any stored credential cannot be authenticated during rotation.

#### Scenario: Rotate credentials
- **WHEN** the operator supplies the previous and replacement keys during migration
- **THEN** encrypted credentials are rewrapped in one transaction and the running application needs only the replacement key
