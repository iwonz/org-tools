# postgresql-runtime Specification

## Purpose
Define PostgreSQL persistence, checked migrations, application and owner role separation,
revisioned transactions, readiness, and normalized security records.
## Requirements
### Requirement: PostgreSQL stores organization and normalized security state
The server SHALL persist one validated organization JSONB document with organization and security
revisions, plus normalized Employee identities, accounts, roles, grants, policies, sessions,
per-account UI state, rate buckets, audit events, and migration checksums. The browser SHALL NOT
connect to PostgreSQL or receive the complete document.

#### Scenario: Restart the server
- **WHEN** the PostgreSQL and application containers restart normally
- **THEN** organization, account, access, audit, and per-account UI data reopen without browser persistence

### Requirement: Schema migrations are explicit, checked, and exclusive
Numbered SQL migrations SHALL have recorded SHA-256 checksums and SHALL be applied by a dedicated
migration command under a PostgreSQL advisory lock. The application process SHALL NOT apply DDL and
SHALL refuse startup for pending, missing, reordered, or changed applied migrations.

#### Scenario: Initialize an empty database
- **WHEN** the migration job connects to an empty supported PostgreSQL database
- **THEN** it creates the exact schema, application role grants, and checksum records before app readiness

#### Scenario: Detect a changed migration
- **WHEN** an applied migration file no longer matches its stored checksum
- **THEN** migration and application startup fail without modifying schema or data

### Requirement: Organization commands use optimistic transactional revisions
Every organization mutation SHALL lock the singleton document row, require the expected organization
and security revisions, validate the complete result, update the Employee identity index and related
security records, and commit atomically. A mismatch or validation failure SHALL make no change unless
the candidate is already the current business document or a Super Administrator request proves with
a canonical SHA-256 business-document hash that the locked document is still its committed baseline.
Timestamp-only differences and JSON object key order MUST NOT create a false conflict. A real
concurrent business or security change MUST still conflict.

#### Scenario: Race two mutations
- **WHEN** two clients submit different commands using the same revision and the second client's committed business document no longer matches the locked document
- **THEN** one may commit and the other receives the current revision without a partial mutation

#### Scenario: Retry an equivalent cross-tab write
- **WHEN** a stale command matches the current business document apart from update timestamps or proves the same canonical committed baseline
- **THEN** the server returns or commits the validated result without overwriting a different concurrent business change

### Requirement: Clients converge through authorized events
The server SHALL publish account-specific authorized patches or refetch instructions after commits.
Security changes SHALL increment the security revision, invalidate bounded projection caches, and
prevent reuse of events or projections produced for another account or revision. A shared PostgreSQL listener SHALL wake streams after commit without carrying customer data. Streams SHALL check session validity, replay durable markers in order, fall back to periodic reconciliation and release subscriptions at cancellation. An interrupted stream SHALL close at most once.

#### Scenario: Revoke visibility in another tab
- **WHEN** an administrator narrows access while an affected account has an open session
- **THEN** the open client drops stale data through refetch or logout before another mutation can use it

#### Scenario: Abort an event stream
- **WHEN** the browser cancels an event stream while its asynchronous read is completing
- **THEN** the server releases the subscription without a duplicate close or unhandled runtime error

#### Scenario: Recover a missed notification
- **WHEN** the listener reconnects or a notification is lost
- **THEN** the stream catches up from committed events and filters out UI markers for other accounts

### Requirement: Audit events are complete and secret-safe
The server SHALL append audit events for authentication outcomes, denied access, organization
commands, security changes, Backup, Restore, and recovery with actor, time, action, target
identifiers, result, and correlation ID.
Passwords, hashes, cookies, session tokens, CSRF values, setup tokens, hidden field values, and Backup
passphrases MUST NOT be recorded.
An installation-local append-only journal SHALL preserve administrative account, access, provider, registration policy and review, Backup, Restore and operator recovery events across replacement. The application SHALL have no update or deletion privileges on this journal.

#### Scenario: Browse retained activity
- **WHEN** a Super Administrator filters or pages through local and restored history
- **THEN** a shared event ID appears once with the local actor ID and the same timestamp and ID ordering as other events

#### Scenario: Audit a denied command
- **WHEN** an authenticated account submits a known command without effective access
- **THEN** the denial is recorded without the protected data or request secrets

### Requirement: Bounded identity and preference persistence
While holding the organization lock, the server SHALL validate the full candidate for duplicate normalized emails, compute changes by Employee UUID, and update only affected identities in a bounded number of statements. Account linking SHALL serialize with these writes. Account preference event creation SHALL use only the current revision columns from the organization row.

#### Scenario: Move a diagram element
- **WHEN** the candidate retains every UUID and normalized email including a roster of 20,000 Employees
- **THEN** the organization transaction issues no identity or account-link synchronization statements

#### Scenario: Change unlinked identities together
- **WHEN** a valid replacement adds, deletes or swaps unlinked emails
- **THEN** the index matches the committed document in at most three identity synchronization statements without touching unrelated rows

#### Scenario: Reject an inconsistent replacement
- **WHEN** a normalized email repeats or a linked identity would be removed or changed
- **THEN** the transaction rejects the entire change before writing the index

#### Scenario: Save preferences
- **WHEN** the server emits an account UI event after authorization
- **THEN** it records the event with both current revisions without reloading either JSON document for the event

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

### Requirement: Bounded event fan-out
The shared listener SHALL batch simultaneous reads in groups of up to 100 subscriptions per pool. Each subscription SHALL retain its cursor, validate its session and receive only ordered global or own-account markers. Cancellation, heartbeat, replay and recovery SHALL remain independent.

#### Scenario: Shared wake
- **WHEN** 100 idle streams on a pool receive one notification
- **THEN** their first pages use one database read and each stream receives only its own authorized results

#### Scenario: Separate tabs
- **WHEN** two subscriptions share a session but have distinct cursors
- **THEN** each receives only its missing markers

#### Scenario: Lost subscription
- **WHEN** a session is revoked during a grouped read
- **THEN** the next validity check closes only the revoked stream
