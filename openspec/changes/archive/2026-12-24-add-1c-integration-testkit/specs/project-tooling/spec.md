## ADDED Requirements

### Requirement: Isolated HR integration test kit
The development toolbox SHALL simulate ZUP, ERP and Accounting directory reads and personnel changes with fictional data, independently of production.

#### Scenario: Replay staffing changes
- **WHEN** a contributor selects a profile, applies a hire, transfer, role change, termination, rehire or cancellation and pages through the data
- **THEN** stable people and assignments reflect only accepted actions, and reset restores deterministic state

#### Scenario: Reject an invalid action
- **WHEN** an action is invalid or a dialog is abandoned
- **THEN** data remains unchanged

#### Scenario: Exercise failure handling
- **WHEN** a contributor selects an outage, truncated response or schema change
- **THEN** only the selected profile simulates that failure and CI can exercise the same protocol locally

#### Scenario: Inspect a live schema
- **WHEN** an operator explicitly requests a metadata check
- **THEN** the probe reports only structural diagnostics and never persists response data or credentials
