## ADDED Requirements

### Requirement: Separate visual changes from directory invalidation
Visual-only changes SHALL update the persisted View without rebuilding the directory model. Changes to fields, employees, tags, hierarchy, assignments, filters or presentation settings affecting membership SHALL invalidate affected derived data.

#### Scenario: Edit a label on the canvas
- **WHEN** a user edits a text element or moves one Unit
- **THEN** persistence observes the change while the directory indexes retain their identity
