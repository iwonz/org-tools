# hr-integrations Specification

## Purpose
Define installation-local employee source settings and operator controls.
## Requirements
### Requirement: Manage employee integrations
Only a Super Administrator SHALL list, create, edit and remove installation-local source profiles and inspect their history. Profiles SHALL start paused and store a bounded schedule.

#### Scenario: Save two sources
- **WHEN** two configuration profiles are saved
- **THEN** their sealed credentials and intervals are isolated and no secret is returned

#### Scenario: Protect state
- **WHEN** a request is invalid, stale, unauthorized or cancelled, or an audit write fails
- **THEN** no configuration change persists

#### Scenario: Transfer an organization
- **WHEN** a backup is restored
- **THEN** installation-bound connections and queued jobs are removed and secrets stay outside the transfer
