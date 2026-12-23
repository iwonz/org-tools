## MODIFIED Requirements

### Requirement: Documentation and gallery cover current product surfaces
The repository SHALL consistently document the authenticated PostgreSQL server, account access,
Backup/Restore, authorized Data Download and image export, six bundled locales, Arabic RTL,
Employees, JSON employee import, Units, global Tags, isolated Editor Views, staffing slots, Calendar, and container
operations without presenting removed browser-only, SQLite, State Import/Export,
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
