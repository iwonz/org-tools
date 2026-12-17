## ADDED Requirements

### Requirement: Review activity by actor across the audit history
Only Super Administrators SHALL query bounded audit pages, newest first in stable order. Audit SHALL
group by day, resolve actors from the current directory, show action and outcome, expose target and
correlation details and support actor, result, date and text filters across the full retained history.

#### Scenario: Investigate an older event
- **WHEN** a Super Administrator filters by account and outcome and opens a further page
- **THEN** matching events retain those filters and show the account, time, action and result
- **AND** clearing filters returns to the newest page

#### Scenario: An actor was not recorded
- **WHEN** the account is unavailable or the event has no actor
- **THEN** the UI shows the recorded identifier or an explicit unknown actor without guessing an identity

#### Scenario: Review a failed login
- **WHEN** an unsuccessful login has a recorded account
- **THEN** the event identifies an attempted sign-in without attributing a verified session to that account

#### Scenario: Reject an invalid query
- **WHEN** an unauthorized account requests history or a filter is malformed
- **THEN** no history or directory entries are returned

### Requirement: Edit access by resource category
Access SHALL separate fields, Tags, Units, Staffing Slots and Views, support resource search,
show the selected context and distinguish read and write audiences and the inherited boundary.

#### Scenario: Select and edit
- **WHEN** a Super Administrator selects a resource and edits its audiences
- **THEN** only an explicit save changes that resource and cancelling restores its stored settings

#### Scenario: Reject invalid access
- **WHEN** a submitted policy exceeds its read or inherited boundary
- **THEN** the editor reports failure and the complete stored policy remains unchanged

### Requirement: Apply scoped checks to derived values and nested writes
The server SHALL check each Employee's template output against that Employee's field audience and
omit concealed Unit IDs from browser management scopes. Projected edits SHALL preserve concealed
values and require applicable grants and write audiences for nested changes.

#### Scenario: Relationship-specific output
- **WHEN** a self-only template is available on one of several readable Employees
- **THEN** only the account's own card includes its computed result

#### Scenario: Restricted changes
- **WHEN** a scoped editor changes a protected assignment or nested resource without its required access
- **THEN** authorization rejects the operation atomically

#### Scenario: Create a populated View
- **WHEN** a user with View creation rights submits a new View with Units, assignments or Slots
- **THEN** the server checks the grants for the embedded operations before creating the View

#### Scenario: Edit a visible value
- **WHEN** an authorized editor submits a projected update alongside concealed fields
- **THEN** concealed values survive unchanged and the response is restricted to readable data
