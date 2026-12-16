## ADDED Requirements

### Requirement: Backup preserves registration and external identity boundaries
Encrypted Backup SHALL include policies, provider configurations, mappings, identity links and pending registrations, excluding client secrets, tokens and in-flight login state. Restore SHALL validate references and disable restored providers pending configuration.

#### Scenario: Restore an installation with pending registrations
- **WHEN** a valid backup is restored
- **THEN** requests remain pending and external users cannot authenticate until the provider is reconfigured

#### Scenario: Refuse invalid role mapping
- **WHEN** a candidate references an absent or Super Administrator role for provisioning
- **THEN** restore fails without modifying live state
