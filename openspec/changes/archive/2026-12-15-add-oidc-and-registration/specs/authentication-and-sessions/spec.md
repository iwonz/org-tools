## ADDED Requirements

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
- **THEN** the server issues a standard local session without duplicate provisioning

#### Scenario: Invalid or cancelled exchange
- **WHEN** a user cancels or a response is invalid, stale, replayed or for an existing unrelated account
- **THEN** no session, identity or Employee is created
