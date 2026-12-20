## ADDED Requirements

### Requirement: Verifiable module entry points
Production architecture checks SHALL resolve directory imports to tracked TypeScript entry files and include them in layer and cycle validation. Editor placement and history helpers, canvas parsing and backup transfer details SHALL live behind module entry points. Public behavior, file format and transactions SHALL remain unchanged.

#### Scenario: Directory imports
- **WHEN** a production import names a directory containing an index file
- **THEN** the graph includes the edge and detects any cycle or layer violation

#### Scenario: Focused changes
- **WHEN** a maintainer edits an extracted helper
- **THEN** the module map selects its owner and the affected tests
