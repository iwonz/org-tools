## ADDED Requirements

### Requirement: Incremental editor history
Stable-order edits SHALL retain only changed records and their inverse values. Undo and redo SHALL preserve selection cleanup, redraw and persistence semantics, merge keys and the 100-entry limit. Structural changes MAY use complete snapshots.

#### Scenario: Move one Unit
- **WHEN** the user completes a single movement
- **THEN** history retains the changed Unit and no unrelated scene rows
