## ADDED Requirements

### Requirement: Account synchronization has one owner
One coordinator SHALL own organization and account UI writes per mounted store, suppress echoes, discard stale reads and reconcile after event stream connection. All preference writes including language changes SHALL use this path.

#### Scenario: Change language during a save
- **WHEN** the user selects a language while a document save is pending
- **THEN** one preference write containing the language follows successful document persistence and failure is surfaced without confirming the selection

#### Scenario: Supersede a controller
- **WHEN** an old controller finishes asynchronous work after disposal
- **THEN** it cannot replace the active account, projection, UI or write status

#### Scenario: Receive a delayed UI event
- **WHEN** the event refers to a local write whose response arrives later
- **THEN** the coordinator consumes the echo and preserves distinct peer changes
