## ADDED Requirements

### Requirement: Dependent account settings follow document saves
The browser SHALL wait for an outstanding local organization save before submitting dependent account settings. It MUST use the latest selection, preserve account isolation and leave server-side filtering intact.

#### Scenario: Create a View while saving is slow
- **WHEN** the user creates a custom View and the account UI debounce expires while the command is pending
- **THEN** no account write submits the new View before the command succeeds
- **AND** after the save, a reload and another idle tab of the same account show the selected View

#### Scenario: Receive a document event and a selection together
- **WHEN** a UI notification for the same account follows a document notification while its refresh is still in flight
- **THEN** the idle tab applies the current authorized selection without losing it to a superseded read

#### Scenario: Reject an organization command
- **WHEN** the document save fails with an unsaved View selection queued
- **THEN** the client reports the failure and does not flush the dependent write as if the View had been saved
