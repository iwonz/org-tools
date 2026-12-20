## ADDED Requirements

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
