# container-delivery Specification

## Purpose
Define secret-safe environment configuration, external bind storage, hardened Compose and Docker
delivery, reproducible development, and verified SemVer GHCR publication.
## Requirements
### Requirement: Environment configuration is explicit and secret-safe
The repository SHALL contain a root `.env.example` listing the complete supported environment contract
without real credentials. A supported initialization command SHALL create a missing mode-0600 `.env`,
generate cryptographically strong setup and database credentials, resolve external storage paths
under the user's home directory, and refuse overwrite, placeholders, relative paths, or paths inside
the checkout. Environment files and secrets SHALL NOT enter images or Git.

#### Scenario: Initialize local configuration
- **WHEN** `.env` is absent and an operator runs environment initialization
- **THEN** a valid file and external PostgreSQL/Backup directories are created without printing secrets

#### Scenario: Protect existing configuration
- **WHEN** `.env` already exists
- **THEN** initialization fails without reading secrets into output or changing the file

### Requirement: Compose is the complete development and deployment runtime
The production Compose model SHALL include external-bind PostgreSQL 18, storage preparation, a
one-shot migration service, and the application. PostgreSQL data SHALL mount from
`ORG_TOOLS_POSTGRES_DATA_PATH` to `/var/lib/postgresql` as a bind and SHALL NOT use a named or
anonymous database volume. A development override SHALL provide local build, hot reload, and a
container toolbox for every documented development and validation command.

#### Scenario: Start a new development environment
- **WHEN** an operator with only Docker and Git initializes environment and starts development Compose
- **THEN** PostgreSQL initializes externally, migrations finish, and the authenticated app becomes ready

#### Scenario: Recreate containers
- **WHEN** all Compose containers are removed and recreated using the same configured paths
- **THEN** PostgreSQL and Backup data persist outside the repository

### Requirement: The production image is minimal and hardened
The multi-stage image SHALL contain patched Next.js standalone runtime output, migrations, bundled
fonts, and local static assets only. The application SHALL run non-root with dropped capabilities, a
read-only root filesystem, no-new-privileges, and explicit writable tmpfs or external Backup storage.
The image and its history SHALL contain no source fixtures, environment files, credentials, VCS data,
SQLite, PostgreSQL data, dumps, Backups, test reports, development dependencies, or remote assets.

#### Scenario: Inspect the production image
- **WHEN** CI exports the image filesystem, configuration, and history
- **THEN** only required runtime files and nonsecret OCI metadata are present and the configured user is non-root

### Requirement: Docker Run reproduces Compose without evaluating environment code
A supported Docker Run workflow SHALL parse only allowlisted `.env` keys without shell evaluation,
create the application network, run PostgreSQL with the same external bind, run migration to
completion, and start the same application image. README SHALL document Compose, Docker Run,
external HTTPS, updates, Backup/Restore, and PostgreSQL major upgrades.

#### Scenario: Deploy through Docker Run
- **WHEN** an operator follows the documented Docker Run workflow with a valid `.env`
- **THEN** it produces the same schema, storage boundaries, readiness, and application behavior as Compose

### Requirement: CI and publication cannot leak organization data
CI databases SHALL be isolated, ephemeral external test paths and SHALL NOT be uploaded. Source,
build-context, production-build, and image checks SHALL reject tracked or packaged environment files,
database or dump material, Backups, credentials, organization fixtures, generated reports, and
forbidden build artifacts, and SHALL validate that the PostgreSQL data mount is an external bind.

#### Scenario: Detect an accidental data file
- **WHEN** database, Backup, live credential, generated environment, or test report material becomes tracked or enters the build context or image
- **THEN** CI and publication fail with the offending path without printing its contents

### Requirement: SemVer releases publish verified public GHCR images
Release Please SHALL maintain the root version, CHANGELOG, release PR, SemVer tag, and GitHub Release.
The first stable release SHALL be `v1.0.0`. Main commits SHALL publish public `edge` and commit tags;
stable releases SHALL publish full, minor, major, and `latest` tags for Linux amd64 and arm64. Images
SHALL include OCI metadata, SBOM, and GitHub provenance, and `latest` SHALL never follow unreleased main.
When Release Please creates a stable release with the repository token, the Release workflow MUST
explicitly dispatch the Container workflow for the exact created tag so token event suppression
cannot omit the versioned image. The dispatch MUST use the repository from the workflow context
and work without a Git checkout.

#### Scenario: Publish a stable release
- **WHEN** a passing Release Please PR is merged and creates a SemVer release
- **THEN** the Release workflow dispatches Container for that exact tag
- **AND** the matching public multi-platform tags, release notes, SBOM, and provenance are available

#### Scenario: Dispatch without a checkout
- **WHEN** a release job creates a tag in a workspace with no local Git repository
- **THEN** the job addresses the Container workflow in the triggering repository at the new tag

#### Scenario: Validate a pull request
- **WHEN** CI runs for a pull request
- **THEN** it builds and tests the production image without publishing any registry tag

#### Scenario: No release is created
- **WHEN** Release Please completes without a new stable release
- **THEN** the Release workflow does not dispatch a versioned Container publication

### Requirement: GHCR publication avoids user-scoped administration

The Container workflow SHALL publish with repository-scoped package permissions and SHALL NOT use a
personal token or call a user-scoped package administration endpoint. Stable delivery SHALL verify
public visibility using an anonymous registry client.

#### Scenario: Publish from main or a release tag

- **WHEN** the repository workflow publishes a valid multi-platform manifest with `packages: write`
- **THEN** it completes after build, push, SBOM, and provenance without a user-package visibility call

#### Scenario: Verify public registry access

- **WHEN** stable delivery is checked with an empty Docker client configuration
- **THEN** the SemVer image pulls without authentication or cached credentials

### Requirement: Development runtime output is isolated per Compose project
The development app service SHALL store its Next.js output and dependencies in disposable
Compose-project-scoped volumes rather than sharing writable runtime directories with the toolbox.
The toolbox SHALL retain separate checkout build output for production validation. Development
runtime output SHALL NOT contain durable organization data and SHALL NOT be used as PostgreSQL or
Backup storage.

#### Scenario: Run concurrent development projects
- **WHEN** two Compose projects use the same checkout or a toolbox install/build runs beside the development app
- **THEN** each development server owns its lock, dependencies, and output without restarting or corrupting the other process

#### Scenario: Remove development resources
- **WHEN** the supported teardown runs with volume removal
- **THEN** the disposable Next.js output is removed while external PostgreSQL and Backup paths remain intact

#### Scenario: Validate the Backup bind after startup
- **WHEN** the preparation service has assigned the Backup directory to the non-root runtime user
- **THEN** the host wrapper can traverse and canonicalize the configured directory without listing or reading mode-0600 Backup files

### Requirement: Browser validation releases proxy connections deterministically

The Compose browser-validation loopback proxy SHALL own and release ordinary HTTP connections and
both sides of every upgraded connection. Its shutdown SHALL be awaitable, idempotent, stop new
connections, and resolve only after the listening server and tracked connections are closed.

#### Scenario: Close an upgraded development connection

- **WHEN** a browser validation completes while a Next.js HMR upgraded connection is active
- **THEN** proxy shutdown closes the browser and upstream sockets and the validation process exits

#### Scenario: Repeat proxy shutdown

- **WHEN** cleanup invokes proxy shutdown more than once after success or failure
- **THEN** every caller observes the same completed shutdown without an exception or leaked handle

### Requirement: Development readiness checks are bounded and diagnosable

The Compose development validation wrapper SHALL bound each readiness request and the aggregate
readiness window. If readiness is not established, it SHALL terminate nonzero and print app service
status and bounded recent app logs without printing environment secrets.

#### Scenario: Development app becomes ready

- **WHEN** the app returns a successful ready response within the bounded retry window
- **THEN** the wrapper starts the Chromium probe and completes normally

#### Scenario: Development readiness stalls

- **WHEN** a ready request stalls or the app never becomes ready before the retry window ends
- **THEN** the request is aborted, the wrapper exits nonzero, and app diagnostics are emitted within the CI job timeout

### Requirement: Development metadata generation uses a constrained permission exception

The development Compose app SHALL be able to create framework-generated, ignored type metadata in a
bind-mounted checkout owned by a different host UID. It SHALL retain the base service's drop-all
capability policy and add back only the filesystem ownership bypass required for that development
write. The production Compose app SHALL remain non-root, read-only, and without added capabilities.

#### Scenario: Start development on a Linux runner

- **WHEN** the checkout is owned by the runner user and the development app starts in Docker Compose
- **THEN** Next.js generates its ignored type metadata, the readiness endpoint succeeds, and the Chromium probe completes

#### Scenario: Start the production Compose application

- **WHEN** Compose starts without the development override
- **THEN** the application runs as its non-root runtime user with a read-only root filesystem and no added Linux capability

### Requirement: Development toolbox Git trust is scoped to its checkout

The development Compose toolbox SHALL allow Git-backed validation against its bind-mounted checkout
when the container and host UIDs differ. It SHALL trust only the fixed `/workspace` repository path
through process-scoped configuration and SHALL NOT write a global Git configuration, trust arbitrary
directories, or change the production application environment.

#### Scenario: Validate a runner-owned checkout

- **WHEN** a root toolbox command invokes Git against `/workspace` owned by the Linux runner UID
- **THEN** Git enumerates the repository and publication validation proceeds without a dubious-ownership error

#### Scenario: Start the production application

- **WHEN** Compose starts without the development override
- **THEN** the web process receives no development Git trust configuration

### Requirement: Gallery comparison bounds software-raster noise

Screenshot generation SHALL preserve an existing maintained PNG when a candidate changes no more
than 256 pixels and every unmarked changed channel differs by at most 3. A candidate outside either
bound SHALL replace the file for review.

#### Scenario: Ignore an imperceptible raster variation

- **WHEN** repeated headless Chromium capture changes at most 256 pixels by no more than 3 channel levels
- **THEN** the maintained PNG remains byte-identical and repeated gallery hashes match

#### Scenario: Surface a meaningful screenshot change

- **WHEN** a candidate exceeds the pixel budget or maximum channel delta outside an explicitly marked raster region
- **THEN** screenshot generation writes the candidate so repository review exposes the change

### Requirement: Production dependencies are patched and auditable
The committed lockfile and production image SHALL resolve application runtime dependencies outside
known high or critical advisory ranges at delivery time. A maintained command SHALL audit production
dependencies explicitly, and Dependabot SHALL continue to monitor npm, Docker, and GitHub Actions.

#### Scenario: Validate a release candidate
- **WHEN** complete validation runs for a release candidate
- **THEN** the production dependency audit passes before the application image is published

#### Scenario: Advisory affects a runtime dependency
- **WHEN** the registry reports a high or critical advisory in the installed production graph
- **THEN** validation blocks delivery until a patched resolution or separately reviewed change is committed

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

### Requirement: Container builds bootstrap the declared package manager

Build and development stages SHALL install the declared pnpm release without assuming Corepack
is bundled. The final image SHALL use the same Node base without copying the pnpm installation.

#### Scenario: Build using a slim Node image
- **WHEN** the base image has npm and no Corepack
- **THEN** the build verifies the package manager version before installing the frozen workspace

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

### Requirement: Source releases and image packages identify the same revision
Stable delivery SHALL verify the GitHub Release and source tag against the release merge commit,
the root SemVer metadata and the published GHCR package. It MUST wait for successful tag publication
including the anonymous pull and verify both Linux platforms and their revision labels.

#### Scenario: Consistent publication
- **WHEN** a stable release is delivered
- **THEN** a published non-prerelease GitHub Release exposes source archives for the merge commit
- **AND** the full version, minor, major and latest image tags resolve to the same multi-platform index
  with matching amd64 and arm64 revision labels

#### Scenario: Incomplete publication
- **WHEN** a tag is stale, a platform is missing or a publisher fails
- **THEN** delivery fails with the affected step and leaves existing releases and tags intact
