## ADDED Requirements

### Requirement: Verify employee sources
A Super Administrator SHALL be able to check metadata on a saved source. Only a bounded diagnostic may be stored.

#### Scenario: Check metadata
- **WHEN** an approved endpoint responds with a valid schema
- **THEN** the panel reports the collection count without exposing source values or changing employees

#### Scenario: Fail closed
- **WHEN** the root is disallowed, the server redirects or the response is incomplete
- **THEN** the operation reports failure without applying any organization changes
