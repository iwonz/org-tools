## ADDED Requirements

### Requirement: Incremental local images and native multi-platform publication

The development and production build stages SHALL use reproducible workspace installation.
Development MUST avoid unnecessary browser installation. Production builds SHALL cache compiler
output separately from runtime files. Each published architecture SHALL use a native runner.

#### Scenario: Develop without browser tests
- **WHEN** the development services start from matching dependency inputs
- **THEN** installed dependencies remain usable without downloading Chromium or reinstalling packages

#### Scenario: Publish both platforms
- **WHEN** both native builds succeed
- **THEN** one index references both verified platform digests with provenance and SBOM

#### Scenario: One platform fails or is cancelled
- **WHEN** either digest is missing
- **THEN** the workflow does not update public image tags
