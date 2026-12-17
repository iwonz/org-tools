## MODIFIED Requirements

### Requirement: Container tooling is reproducible
The development and CI toolbox SHALL pin Node, pnpm, PostgreSQL, browser, and OpenSpec versions through
tracked image and lock inputs. Docker and Git alone SHALL remain sufficient for development and
validation through the launcher. A root justfile SHALL expose development, build, test, validation,
screenshot, migration and specification tasks without requiring a host JavaScript package manager.
The development launcher SHALL reconcile stale disposable dependency volumes without an interactive
prompt or application restart loop.

#### Scenario: Validate a clean checkout
- **WHEN** a contributor initializes `.env` and runs the documented Compose validation entry point
- **THEN** the pinned toolbox executes the complete repository checks without host Node or pnpm

#### Scenario: Start after a dependency graph change
- **WHEN** a contributor runs `just dev` after tracked dependency inputs have changed while an older
  project-scoped dependency volume exists
- **THEN** pnpm refreshes the disposable volume non-interactively and the development application
  reaches readiness without deleting PostgreSQL or Backup data

#### Scenario: Discover commands
- **WHEN** a contributor invokes just without arguments
- **THEN** it lists the available recipes without requiring environment files or starting services

#### Scenario: Run checks or build
- **WHEN** a contributor runs lint, typecheck, unit tests or the production build through just
- **THEN** only the toolbox is required and errors fail the recipe

#### Scenario: Run a filtered browser suite
- **WHEN** a contributor passes filters with spaces or shell metacharacters
- **THEN** just forwards them as literal arguments to the isolated validation runtime
- **AND** the launcher cleans temporary resources on success, failure or interruption

#### Scenario: Validate the command surface
- **WHEN** static CI runs
- **THEN** it exercises the justfile with the pinned command runner and preserves service-free checks
