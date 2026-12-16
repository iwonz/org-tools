## ADDED Requirements

### Requirement: Container builds bootstrap the declared package manager

Build and development stages SHALL install the declared pnpm release without assuming Corepack
is bundled. The final image SHALL use the same Node base without copying the pnpm installation.

#### Scenario: Build using a slim Node image
- **WHEN** the base image has npm and no Corepack
- **THEN** the build verifies the package manager version before installing the frozen workspace
