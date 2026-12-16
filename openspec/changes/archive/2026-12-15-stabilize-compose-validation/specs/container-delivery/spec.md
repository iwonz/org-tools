## ADDED Requirements

### Requirement: PostgreSQL can traverse generated storage

The launcher SHALL keep the enclosing storage directory private and prepare a searchable PostgreSQL
mount root without granting non-owners directory listing or write access. Readiness MUST require
the server to accept TCP connections after initialization.

#### Scenario: Initialize a Linux bind mount

- **WHEN** the host user and database process have different IDs
- **THEN** the database process can reach its private nested cluster and migrations wait for TCP readiness

#### Scenario: Reuse an environment

- **WHEN** initialization encounters an existing environment file
- **THEN** it preserves the configured paths, data, and permissions
