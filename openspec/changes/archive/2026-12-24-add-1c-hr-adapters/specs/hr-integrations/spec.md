## ADDED Requirements

### Requirement: Discover HR source capabilities
The server SHALL inspect actual metadata and report unsupported, directory or employment history capability independently of operator-selected configuration.

#### Scenario: Limited publication
- **WHEN** only identity and directory columns are exposed
- **THEN** no dismissal or leadership is inferred

#### Scenario: Incompatible schema
- **WHEN** an employee identity link is missing
- **THEN** the source cannot produce a snapshot

### Requirement: Normalize personnel data
The server SHALL join stable identities and reduce dated records per employment, retaining simultaneous jobs and explicit end status.

#### Scenario: Future and additional work
- **WHEN** one employment ends while another is active
- **THEN** the individual remains active and future events are deferred

#### Scenario: Ambiguous snapshot
- **WHEN** history or keys conflict
- **THEN** the reader aborts before any application
