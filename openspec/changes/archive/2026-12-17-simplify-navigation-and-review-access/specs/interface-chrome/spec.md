## MODIFIED Requirements

### Requirement: Navigation reflects account access
The responsive sidebar SHALL preserve its compact and expanded geometry and current workflow order,
remove State Import/Export, and add an account menu. Administration SHALL appear only for a Super
Administrator inside that account menu and SHALL NOT occupy a product-navigation item. Workflow
actions SHALL render only when their command is permitted. Editor SHALL retain its full-height
canvas behavior. The account control SHALL appear above navigation with a visible linked
Employee avatar or account initial and expanded identity. New desktop accounts SHALL begin with an
expanded sidebar. Saved preferences SHALL take precedence. Theme and language SHALL remain
together in the footer.

#### Scenario: Render an Employee account
- **WHEN** an authenticated Employee opens the shell
- **THEN** only readable destinations and permitted actions appear and Administration is absent from both product navigation and the account menu

#### Scenario: Render a Super Administrator
- **WHEN** a Super Administrator opens the account menu
- **THEN** a localized Administration action opens Users, Roles, Access, Audit, and Backup without adding Administration to product navigation

#### Scenario: Restore an inaccessible Administration tab
- **WHEN** an account without Super Administrator access restores `administration` as its active UI tab
- **THEN** the shell selects the first readable product destination and does not request Administration data

#### Scenario: Choose a workflow directly
- **WHEN** the user opens the sidebar or switches workflows
- **THEN** no destination picker, global search shortcut or repeated workspace heading is present
- **AND** a short localized collapse action and each workflow's own record search remain available

## REMOVED Requirements

### Requirement: Search readable destinations
**Reason**: Authorized workflow tabs already expose every available destination.
**Migration**: Use the sidebar directly and keep search within the active workflow.
