## ADDED Requirements

### Requirement: React and its renderer stay in sync

The UI SHALL resolve React and React DOM at the same version and use compatible type declarations.

#### Scenario: Upgrade the renderer
- **WHEN** the UI dependencies are installed from the lockfile
- **THEN** the React and React DOM runtime versions match and the UI passes type checking
