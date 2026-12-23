## MODIFIED Requirements

### Requirement: Employee management actions share the application header
The Employees section SHALL register authorized Employee model, Tags, Import JSON and Add
Employee actions in the shared header with leading thematic icons. Narrow headers SHALL retain
accessible icon-only actions and tooltips without changing header height.

#### Scenario: Open Employee management
- **WHEN** a user activates Employee model or Tags
- **THEN** the corresponding localized modal opens without replacing the Employees workflow

### Requirement: Current transfer actions use permission-aware focused workflows
Backup/Restore SHALL remain inside Super Administrator Administration, while Data Download and Editor
export SHALL use their existing focused surfaces and effective permissions. These workflows MUST NOT
expose legacy State controls. Employee JSON import SHALL open separately from Employees for Super Administrators.

#### Scenario: Open complete recovery
- **WHEN** a Super Administrator activates Backup or Restore
- **THEN** focus enters the Administration workflow and returns to its trigger on close or completion

#### Scenario: Open authorized output
- **WHEN** an account activates Data Download or an Editor export it can use
- **THEN** the focused output surface contains only resources from its authorized projection

#### Scenario: Open the import dialog
- **WHEN** a Super Administrator opens Employees with an empty or populated directory
- **THEN** the import action opens a localized dialog with mapping, duplicate rules, a preview and bulk selection
- **AND** closing it returns focus to the action
