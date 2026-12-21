## REMOVED Requirements

### Requirement: Current repository excludes GitHub Pages delivery
**Reason**: Visitors need a public product overview without installing a server.
**Migration**: Allow one isolated, static marketing artifact. Continue to reject any static export of the authenticated editor.

## ADDED Requirements

### Requirement: Public product landing page
The project SHALL publish an English marketing site from main at the repository Pages path. It SHALL offer an illustrated introduction, a keyboard-accessible gallery of synthetic product screenshots and a working installation path. All page resources SHALL be local. The artifact SHALL contain only explicitly selected public files. The authenticated application SHALL remain a separate server deployment.

#### Scenario: Explore the product
- **WHEN** a visitor opens the project URL on desktop or mobile
- **THEN** the visitor can explore product images, expand and dismiss previews, and reach installation, documentation and source without connecting to an installation

#### Scenario: Publish a change
- **WHEN** main changes a landing asset
- **THEN** the dedicated workflow checks and uploads only the static public files and limits deployment to main
- **AND** the site includes no application export, organization documents, credentials, analytics or calls to product APIs

## MODIFIED Requirements

### Requirement: Documentation and gallery cover current product surfaces
The repository SHALL consistently document the authenticated PostgreSQL server, account access,
Backup/Restore, authorized Data Download and image export, six bundled locales, Arabic RTL,
Employees, Units, global Tags, isolated Editor Views, staffing slots, Calendar, and container
operations without presenting removed browser-only, SQLite, State Import/Export, Employee Import,
Analytics or Open Position behavior as current. GitHub Pages SHALL describe the product and link to installation. Historical OpenSpec archives and
Git history MAY retain completed records. The maintained gallery SHALL contain exactly 56 synthetic
PNG files and README SHALL feature the nine current product surfaces, an illustrated overview and a Docker quick start.

#### Scenario: Validate current documentation
- **WHEN** repository validation scans current capability specs, documentation, contribution templates, and automation
- **THEN** current behavior and terminology agree with implemented routes, persistence, delivery, and maintained tests

#### Scenario: Run the site checks alongside static analysis
- **WHEN** Fast runs the complete unit suite alongside the other static checks with more than four CPUs available
- **THEN** Vitest uses at most four workers and preserves all tests and their existing time limits

#### Scenario: Generate the current gallery
- **WHEN** screenshot generation runs twice against the authenticated production server
- **THEN** exactly 56 declared synthetic PNG files are replaced and both SHA-256 manifests match

#### Scenario: Inspect README previews
- **WHEN** a visitor opens README
- **THEN** nine current product previews are featured and every linked PNG exists

### Requirement: Validation and gallery cover Editor distribution mode
Repository validation SHALL cover strict View UI state, manual and Live membership, bounded
derivation, context-switch accessibility, persisted highlighting, single-selection connections,
multi-selection suppression, collapsed fallbacks, output exclusion, localization, and browser
diagnostics. The deterministic gallery SHALL contain exactly 56 PNGs while README retains nine
featured frames.

#### Scenario: Generate distribution frames
- **WHEN** screenshot generation runs twice from unchanged source and fixtures
- **THEN** all 56 hashes match and supporting frames show status highlighting plus selected placement connections

#### Scenario: Validate the large Editor
- **WHEN** 20,000 Employees and 4,000 Units exercise distribution mode
- **THEN** selection and viewport changes do not rebuild membership indexes, scan all Units, or write organization state

#### Scenario: Validate a large noted Editor
- **WHEN** performance coverage renders 20,000 Employees and 4,000 Units with closed notes
- **THEN** no note Markdown is parsed, no organization write occurs, and spatial canvas behavior
  remains bounded
