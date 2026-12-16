## ADDED Requirements

### Requirement: Validation and publication use explicit public image sources

The supported Docker build, validation and publication paths SHALL run without Docker Hub
credentials or direct Docker Hub pulls and MUST retain native platform and release checks.

#### Scenario: Build with no Hub access
- **WHEN** a clean runner prepares the application, PostgreSQL, storage and build tools
- **THEN** it uses the embedded Dockerfile frontend and explicit public image sources

#### Scenario: Missing build input
- **WHEN** a required image cannot be acquired or verified
- **THEN** the affected check fails and publication cannot tag an incomplete index

#### Scenario: Handle throttled runtime pulls
- **WHEN** a hosted runner cannot pull a storage helper or database image from one source
- **THEN** it tries another public source with the same pinned multi-platform digest
- **AND** it prepares the images sequentially and fails before starting services if neither source works
