## MODIFIED Requirements

### Requirement: Large-model validation remains bounded
Automated checks SHALL exercise 20,000 Employees and 4,000 Units with identity, Tag, custom field,
filter, and output indexes, and SHALL fail on organization serialization or complete-list
rendering caused only by UI interaction.

#### Scenario: Filter the large fixture
- **WHEN** a custom filter changes on the maintained fixture
- **THEN** indexed matching and virtualized options respond without rebuilding organization state

### Requirement: Advanced fields and paste arbitration are regression tested
Automated checks SHALL cover exact state parsing, definition and value validation, filters, Template and JSON output, Calendar indexing, accessible switches, custom-option commits, and keyboard paste event ordering while retaining the 20,000 Employee and 4,000 Unit target.

#### Scenario: Run the publication checks
- **WHEN** the full repository validation lifecycle runs
- **THEN** advanced-field workflows and single-paste behavior pass in the authenticated server runtime without console, resource, localization, or privacy failures

## ADDED Requirements

### Requirement: Current transfer scenarios agree across capabilities
Fast validation SHALL identify current specifications that call for removed Employee transfer forms, mappings or review steps. Explicit absence requirements and historical change records MUST remain valid.

#### Scenario: Review a conflicting workflow
- **WHEN** a current scenario requires a mapped upload or its review screen
- **THEN** the contract check reports the source path and the conflicting text without modifying any files
