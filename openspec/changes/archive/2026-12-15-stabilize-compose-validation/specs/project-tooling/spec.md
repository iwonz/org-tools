## ADDED Requirements

### Requirement: Runtime dependencies follow validation scope

Fast and the standalone dependency audit SHALL run without starting database or migration services.
Stateful browser and gallery jobs SHALL use the built production application with isolated storage
and bounded readiness checks. Dedicated runtime jobs MUST exercise development startup separately.

#### Scenario: Run static CI

- **WHEN** a clean checkout runs the static job
- **THEN** the toolbox executes Fast and the dependency audit without initializing PostgreSQL

#### Scenario: Run browser or gallery evidence

- **WHEN** a browser or screenshot job starts
- **THEN** the checked-out application is built, migrations complete, and the production server is healthy before tests run
- **AND** failure or cancellation releases the isolated runtime without affecting configured storage
