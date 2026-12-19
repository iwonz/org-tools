## ADDED Requirements

### Requirement: UI styles use one Tailwind compiler version
The UI workspace and its PostCSS adapter SHALL resolve the same Tailwind CSS version from the frozen dependency tree.

#### Scenario: Update the PostCSS adapter
- **WHEN** a dependency update installs a different compiler version under the adapter
- **THEN** the dependency regression check fails until the workspace resolves the same version
