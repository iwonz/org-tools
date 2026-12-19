## ADDED Requirements

### Requirement: Bounded Backup creation
Manual and pre-replacement Backup SHALL read portable history in batches of at most 256 records within the source transaction, validate each batch and enforce cumulative limits. The serializer SHALL process nested organization data incrementally. Both paths SHALL use the completed encrypted segments without concatenating a second archive.

#### Scenario: History spans multiple batches
- **WHEN** audit history spans batches, including rows with the same timestamp
- **THEN** the archive contains every portable row exactly once in timestamp and ID order
- **AND** the existing Restore reader accepts the completed artifact

#### Scenario: A late batch fails
- **WHEN** a later batch has an invalid actor or exceeds a cumulative limit
- **THEN** creation fails before producing a download or initiating replacement
