## ADDED Requirements

### Requirement: Product modules have checked ownership and explainable feedback
Repository tools SHALL expose module ownership, capability references, focused tests, dependency impact and structural complexity through Just. Fast SHALL reject unclassified production sources and dependencies on private code of a different encapsulated module. The planner SHALL include declared dependent feedback and retain wider evidence when classification is unknown.

#### Scenario: Trace a View control
- **WHEN** a contributor requests impact for the View toolbar
- **THEN** the plan includes Editor and state scenarios and Editor screenshots

#### Scenario: Trace audit changes
- **WHEN** the audit log UI changes
- **THEN** feedback includes access tests and Administration screenshots

#### Scenario: Reject incomplete ownership
- **WHEN** a production source has no known layer or module
- **THEN** Fast identifies the source and fails without changing it

#### Scenario: Ask for an unknown module
- **WHEN** a context or focused test request names an unknown module
- **THEN** the command exits unsuccessfully without running an unrelated suite
