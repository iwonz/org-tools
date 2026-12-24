## ADDED Requirements

### Requirement: Apply lifecycle policies
Super Administrators SHALL choose automatic, reviewed or ignored actions for hires, transfers, returns and last-job terminations. Each transition SHALL be idempotent.

#### Scenario: Transfer under review
- **WHEN** a scheduled transfer requires review
- **THEN** the previous assignment checkpoint and values remain until a fresh confirmation

#### Scenario: End of an additional job
- **WHEN** another job remains active
- **THEN** the person stays active

#### Scenario: Uncertain history
- **WHEN** a previously accepted job disappears
- **THEN** the worker cannot infer dismissal
