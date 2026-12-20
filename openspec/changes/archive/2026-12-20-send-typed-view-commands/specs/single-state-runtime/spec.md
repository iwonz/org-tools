## ADDED Requirements

### Requirement: Typed element and Unit commands
A single canvas update or deletion, Unit replacement or settings change SHALL send a typed patch on the exact authorized View and both revisions. Acknowledgements SHALL use authorized data and fall back to the full projection on other changes. The server SHALL retain graph validation and authorization.

#### Scenario: Change one element
- **WHEN** one existing text, sticker or arrow is edited
- **THEN** the request size depends on that element and the editor does not serialize unrelated records

#### Scenario: Reject stale edits
- **WHEN** the View, object or revision no longer matches
- **THEN** the server rejects the update without mutating the document
