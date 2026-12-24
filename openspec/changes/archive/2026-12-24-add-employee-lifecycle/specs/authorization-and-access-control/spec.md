## ADDED Requirements

### Requirement: Employment-based access suspension
A configured verified final termination SHALL disable the linked ordinary account and revoke sessions in the same transaction. Super Administrators SHALL be protected. Rehire SHALL NOT grant access automatically.

#### Scenario: Last employment ends
- **WHEN** a confirmed final termination becomes effective and its policy permits application
- **THEN** the ordinary account is disabled and sessions are revoked without removing the employee

#### Scenario: Ended binding
- **WHEN** self-enrollment attempts to activate an employee with a suspended binding
- **THEN** no new account is created
