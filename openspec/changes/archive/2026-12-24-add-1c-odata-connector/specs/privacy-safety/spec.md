## MODIFIED Requirements

### Requirement: Organization data stays within the self-hosted trust boundary
Organization, authentication, access, audit, Backup, search, and export data SHALL travel only among
the user's browser, the same-origin Org Tools server, its configured PostgreSQL database, and explicit
operator-controlled files, with a narrow exception for protocol traffic during user-initiated sign-in
to an explicitly configured OIDC provider. The server MAY request explicitly approved employee sources using
only their own service credentials and read-only requests. Product data SHALL NOT be sent to remote
synchronization, telemetry, logging, avatar, analytics or third-party storage services.

#### Scenario: Use the complete product
- **WHEN** users authenticate, edit, search, filter, render, download, back up, or restore data
- **THEN** no organization data or local credential is sent to a third-party network destination

#### Scenario: View login options
- **WHEN** the anonymous login page loads
- **THEN** only enabled provider names and identifiers and public signup options are offered without contacting providers or disclosing secrets

#### Scenario: Explicit employee source access
- **WHEN** a configured HR source is read
- **THEN** its dedicated server-side client sends only a bounded GET to the approved root with no local organization values or credentials
