## ADDED Requirements

### Requirement: UI synchronization preserves local edits

The browser MUST keep per-account UI updates separate from the authorized organization document.
It SHALL reject stale reads and preserve newer organization and security revisions during UI writes.

#### Scenario: Finish an arrow while a UI refresh is in flight
- **WHEN** an earlier account UI read returns during or after local arrow creation
- **THEN** the new arrow remains visible and undoable and a successful command remains durable

#### Scenario: Apply current peer preferences
- **WHEN** a valid UI notification arrives at an idle tab with an unchanged organization revision
- **THEN** the tab applies the preferences without replacing the document or its history

#### Scenario: Discard a cancelled or superseded read
- **WHEN** the controller is inactive or a local change has superseded a pending UI response
- **THEN** the stale response cannot replace the active document or the newer local selection
