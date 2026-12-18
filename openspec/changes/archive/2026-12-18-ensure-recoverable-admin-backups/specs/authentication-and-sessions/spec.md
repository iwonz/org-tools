## MODIFIED Requirements

### Requirement: State-changing requests resist forgery and guessing
Mutations SHALL use JSON except for a bounded binary Restore envelope on the Backup endpoint. Authenticated mutations SHALL require the session-bound CSRF token, exact configured
origin, and acceptable Fetch Metadata. CORS SHALL remain disabled. Setup and login SHALL use bounded
identifier and installation failure buckets and constant-shape errors. Security secrets MUST NOT be
written to audit or operational logs.

#### Scenario: Reject a forged command
- **WHEN** an authenticated command lacks a valid CSRF token or exact origin evidence
- **THEN** the server rejects it before authorization or mutation

#### Scenario: Bound repeated login failures
- **WHEN** repeated incorrect credentials exceed either configured bucket
- **THEN** further attempts are temporarily rate-limited without revealing account existence
