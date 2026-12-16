## ADDED Requirements

### Requirement: Modal primitives share compatible focus context

Dialog, alert dialog, popover and select SHALL share compatible focus and dismissal layers.

#### Scenario: Interact with a nested control
- **WHEN** a user opens a dialog and interacts with a portalled control
- **THEN** focus follows the active layer and the provider emits no context warning
