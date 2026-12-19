# authentication-and-sessions Specification

## Purpose
Define first-account setup, Employee-linked account identity, password policy, bounded sessions,
request-forgery protection, rate limiting, and local administrator recovery.
## Requirements
### Requirement: Initial setup creates the first Super Administrator once
An installation with no accounts SHALL expose only the setup workflow. Setup SHALL require the
configured token, a valid unique email, and a valid password, SHALL create an active Super
Administrator atomically, and SHALL become unavailable after the first account exists. The token
MUST NOT appear in a URL, response, audit value, or log.

#### Scenario: Complete initial setup
- **WHEN** the database has no account and a user submits the matching setup token and valid credentials
- **THEN** exactly one active Super Administrator is created and the setup endpoint is disabled

#### Scenario: Reject later setup
- **WHEN** any account already exists and a caller submits the setup endpoint
- **THEN** the request reveals no setup state and creates no account

### Requirement: Accounts use unique Employee-linked email identities
Account email SHALL be normalized by trim, NFKC, and locale-independent case folding. Every active
non-Super-Administrator account SHALL link to exactly one Employee with that unique normalized
email, and an Employee SHALL link to at most one account. Only a Super Administrator MAY remain
unlinked. Linked Employee email changes SHALL use one reauthenticated Administration transaction,
and linked Employees SHALL NOT be deleted.

#### Scenario: Create a linked account
- **WHEN** a Super Administrator creates an account for an unlinked Employee with a unique email
- **THEN** the account stores the stable Employee link and receives a generated temporary password

#### Scenario: Prevent identity divergence
- **WHEN** an ordinary Employee edit or deletion would change a linked identity
- **THEN** the operation is rejected without changing the Employee or account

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

### Requirement: State-changing requests resist forgery and guessing
Mutations SHALL use JSON except for a bounded binary Restore envelope on the Backup endpoint. Authenticated mutations SHALL require the session-bound CSRF token, exact configured
origin, and acceptable Fetch Metadata. CORS SHALL remain disabled. Setup and login SHALL use bounded
identifier and installation failure buckets and constant-shape errors. Security secrets MUST NOT be
written to audit or operational logs.

#### Scenario: Reject a forged command
- **WHEN** an authenticated command lacks a valid CSRF token or exact origin evidence
- **THEN** the server rejects it before authorization or mutation

#### Scenario: Bound repeated login failures
- **WHEN** repeated incorrect credentials exceed either configured bucket
- **THEN** further attempts are temporarily rate-limited without revealing account existence

### Requirement: Administrative recovery is local and audited
A local interactive command SHALL reset an active Super Administrator password through PostgreSQL,
require a TTY, revoke that account's sessions, require password replacement, and append an audit
event. It SHALL NOT print stored hashes, session values, or database credentials.

#### Scenario: Recover a Super Administrator
- **WHEN** an operator runs the recovery command in a TTY and identifies an active Super Administrator
- **THEN** a generated temporary password is shown once on the terminal after commit and all prior sessions become unusable
- **AND** the audit identifies the local operator and affected account separately

#### Scenario: Roll back recovery
- **WHEN** recovery cannot commit the credential, revocation, local audit and security notification together
- **THEN** no temporary password is displayed and the original account and sessions remain current

### Requirement: Password registration and OIDC share an activation policy
Password signup SHALL start disabled. The approval switch SHALL default on for new password and OIDC registrations. Pending requests SHALL have no session or organization access. Activation SHALL link an eligible unclaimed Employee or create one with a UUID v4 and initialize the account and UI atomically. Password signup SHALL use bounded requests, rate limiting, password hashing and generic duplicate responses.

#### Scenario: Review either kind of registration
- **WHEN** approval is enabled and an eligible new user registers
- **THEN** only a request is created and the user can sign in after approval
- **AND** rejection creates no Employee or account

#### Scenario: Activate immediately
- **WHEN** review is off and a new email has no existing card
- **THEN** activation creates one Employee and one linked account without administrator action

#### Scenario: Protect existing identities
- **WHEN** a password applicant claims an existing card without approval, or signup is disabled
- **THEN** the server does not grant access or mutate the card

### Requirement: Interactive OIDC sign-in verifies the external identity
The server SHALL use a browser-bound one-use authorization code flow with S256 PKCE, state, nonce, issuer-specific redirect, signature, issuer, audience, expiry and verified email checks. It MUST use the provider and subject as identity and SHALL preserve disabled accounts. Provider-only users SHALL have no local password access.

#### Scenario: Repeat login
- **WHEN** a known external subject authenticates with matching email
- **THEN** the server applies the same administrator factor requirement as a password login and issues a local session only after all required checks, without duplicate provisioning

#### Scenario: Invalid or cancelled exchange
- **WHEN** a user cancels or a response is invalid, stale, replayed or for an existing unrelated account
- **THEN** no session, identity or Employee is created

### Requirement: People manage several sign-in methods on one profile
A signed-in user SHALL be able to connect multiple administrator-enabled providers and retain their email and password. A provider-only user MAY set an initial password after a fresh login. Changes SHALL require a valid session and CSRF. Connecting and disconnecting SHALL require password reauthentication. Matching emails alone MUST NOT confer access. The application SHALL keep identity keys unique and preserve at least one credential.

#### Scenario: Link an additional provider
- **WHEN** the authenticated owner confirms a password and completes a session-bound OIDC flow with the same verified email
- **THEN** the new sign-in method accesses the same account, Employee and permissions without another registration

#### Scenario: Reject a conflicting or cancelled flow
- **WHEN** a link is cancelled, replayed, claimed elsewhere, has a mismatched email or returns under another session
- **THEN** no credentials, users or permissions are created or changed

#### Scenario: Disconnect an additional method
- **WHEN** the owner confirms the password and removes any connected provider
- **THEN** that method loses access, other sessions are revoked and the password remains usable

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
