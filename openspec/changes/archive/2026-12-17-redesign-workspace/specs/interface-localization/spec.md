## MODIFIED Requirements

### Requirement: Users can switch locale without routing
The application SHALL provide a language sidebar action immediately after theme that opens a
compact modal with all six choices. Each row SHALL show a localized language name and its autonym
with native-radio semantics and a selected indicator. Selection SHALL immediately update metadata
and direction, persist in the authenticated account UI state, notify the account's other open
clients through authorized UI events, and close the modal without route navigation or reload.

#### Scenario: Open language settings
- **WHEN** a user activates Language in compact or expanded sidebar mode
- **THEN** focus moves into a localized modal containing all six language choices

#### Scenario: Runtime switch
- **WHEN** a user chooses another language
- **THEN** open copy, accessibility names, document metadata, direction, state, and preference update
  in place, the modal closes, focus returns safely, and other open clients converge through the
  account-scoped event stream
