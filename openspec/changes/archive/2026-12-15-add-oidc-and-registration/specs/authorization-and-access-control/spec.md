## ADDED Requirements

### Requirement: Super Administrators control admission and federated roles
Only Super Administrators SHALL configure registration and OIDC providers, review pending requests and approve or reject each request once. Each enabled provider SHALL resolve the first matching group in configured order or its fallback role when groups are absent or unmatched. Automatic roles MUST exclude Super Administrator. Provider changes SHALL revoke affected sessions.

#### Scenario: Reconcile groups
- **WHEN** a returning user loses all mapped groups
- **THEN** the configured fallback replaces the old role and previous sessions are revoked

#### Scenario: Reject invalid administration
- **WHEN** a caller lacks authority, a mapped role is invalid or a decision conflicts with an existing account
- **THEN** the transaction fails without partial changes
