## ADDED Requirements

### Requirement: Fast development and explicit cache control

The launcher SHALL reuse current development images, support forced rebuild, stop and clean,
and default to Turbopack with a webpack fallback. The launcher MUST preserve validation coverage.

#### Scenario: Change a dependency input
- **WHEN** the lockfile, workspace settings, manifest or build recipe changes
- **THEN** development builds current images before startup and aborts if the build fails

#### Scenario: Stop or clean
- **WHEN** the developer stops services or explicitly cleans development caches
- **THEN** stopping preserves caches and cleaning removes only disposable project volumes
- **AND** neither command removes external database or backup data

#### Scenario: Unsupported compiler
- **WHEN** a launcher request specifies an unsupported compiler
- **THEN** the launcher rejects it before starting services

#### Scenario: Restore a warm compiler cache on a hosted runner
- **WHEN** a prior build has a matching cache
- **THEN** the runner restores the cache before any Compose mount can create root-owned output

#### Scenario: Prepare the large Editor after a cold navigation
- **WHEN** the saved Editor tab opens with 20,000 Employees and 4,000 Units
- **THEN** validation waits for the selected tab and canvas before measuring interactions
- **AND** setup and measurement failures both trigger bounded baseline restoration
- **AND** the structural checks and interaction timing limits remain in force
