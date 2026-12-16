## ADDED Requirements

### Requirement: Encrypted Backup preserves every linked method
Backup SHALL retain provider presets, administrator-assigned roles, password hashes and all identity links. Restore MUST validate link uniqueness, credential availability and references before replacing data.

#### Scenario: Restore linked identities
- **WHEN** a valid backup contains a profile with multiple identities
- **THEN** all links survive, the password remains usable and providers start disabled

#### Scenario: Invalid identity graph
- **WHEN** a link is duplicated, has no owner or references a missing provider
- **THEN** Restore rejects the entire candidate and preserves live accounts and sessions

## MODIFIED Requirements

### Requirement: Backup preserves registration and external identity boundaries
Encrypted Backup SHALL include policies, provider configurations, identity links and pending registrations, excluding client secrets, tokens and in-flight login state. Restore SHALL validate references and disable restored providers pending configuration.

#### Scenario: Restore an installation with pending registrations
- **WHEN** a valid backup is restored
- **THEN** requests remain pending and each provider remains unavailable for sign-in until reconfigured, while previously set local passwords still work for active accounts

#### Scenario: Refuse role overrides
- **WHEN** a candidate embeds a role override in a pending request or a provider configuration
- **THEN** restore fails without modifying live state
