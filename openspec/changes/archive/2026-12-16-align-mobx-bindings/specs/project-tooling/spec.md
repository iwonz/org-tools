## ADDED Requirements

### Requirement: Observable stores share one compatible runtime

The UI SHALL use one MobX runtime compatible with its React bindings and preserve the existing
observation depth of store values.

#### Scenario: Replace a store reference
- **WHEN** an action replaces a reference-tracked value
- **THEN** observers see the new value without recursively converting its nested data
