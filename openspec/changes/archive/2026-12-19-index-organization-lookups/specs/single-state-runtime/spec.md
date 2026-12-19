## ADDED Requirements

### Requirement: Deterministic indexed membership and sorting
Organization model construction SHALL reuse English numeric base collation and index positions once per manual Unit while retaining membership order and the first matching position.

#### Scenario: Large manual team
- **WHEN** members and positions are listed in different orders
- **THEN** each employee keeps the first matching position and the existing boss flag
