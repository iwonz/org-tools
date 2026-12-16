## ADDED Requirements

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
