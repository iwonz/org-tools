## ADDED Requirements

### Requirement: Measure completed editor writes
The large Editor test SHALL record numeric commit preparation and response times, request bytes, full model rebuilds and history snapshot counts alongside existing samples. Deterministic bounds SHALL apply independently of runner speed.

#### Scenario: Commit a long text
- **WHEN** typing ends and the user commits a draft
- **THEN** the test verifies a single acknowledged write and checks the recorded bounds
