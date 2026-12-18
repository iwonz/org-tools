## ADDED Requirements

### Requirement: Store and reuse embedded Employee avatars by identity
PostgreSQL SHALL store bounded embedded Employee avatars by stable Employee ID separately from the organization JSONB. An organization command MAY reuse an unchanged avatar only on its own Employee in the account's current authorized projection. Backup and Restore SHALL preserve embedded avatars and projection checks SHALL apply before any response.

#### Scenario: Upgrade a populated installation
- **WHEN** the checked migration runs
- **THEN** avatar values move without changing Employee order, IDs, revisions or links

#### Scenario: Save a layout
- **WHEN** the layout changes with all avatars unchanged
- **THEN** the browser and server can exchange the edit without repeating those bytes and no avatar rows are rewritten

#### Scenario: Reject unsafe reuse
- **WHEN** a retained ID is duplicated, absent, unreadable, ambiguous or from an obsolete revision
- **THEN** the server rejects the request without revealing another image or partially writing data

#### Scenario: Remove an avatar or roll back
- **WHEN** a picture or Employee is removed
- **THEN** the corresponding avatar disappears on commit and survives rollback

#### Scenario: Transfer an installation
- **WHEN** a matching-schema encrypted backup is restored
- **THEN** the images are recovered from the validated payload without remote lookups
