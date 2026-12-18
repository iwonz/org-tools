## MODIFIED Requirements

### Requirement: Effective access combines one role and additive direct grants
Every account SHALL have exactly one fixed role (Employee or Super Administrator) and MAY have direct grants. A grant SHALL contain one
registered permission and a scope allowed by that permission. Direct grants SHALL only add access.
The immutable Super Administrator role SHALL bypass permission and resource-policy evaluation, and
the last active Super Administrator SHALL NOT be disabled, demoted, or made unlinked by an invalid
transition.

#### Scenario: Evaluate an Employee account
- **WHEN** an account has a role grant and an additional direct grant
- **THEN** its effective permission set is their union with invalid scopes excluded by validation

#### Scenario: Convert previous roles
- **WHEN** the installation migrates
- **THEN** Manager and custom accounts become Employees, special role grants disappear and other individual operations retain their bounds except for withdrawn Backup and Restore grants

#### Scenario: Protect the final administrator
- **WHEN** a command would remove the last active Super Administrator
- **THEN** the complete command is rejected and an audit event records the denial

### Requirement: Permissions cover all protected product mutations
The permission registry SHALL separately represent Employee read/create/update/delete/assignment
and model update; Tag create/update/delete/assignment; Unit read/create/update/delete/reparent/boss;
system Editor read/layout; custom View read/create/update/delete; Staffing Slot create/update/delete;
Calendar read; Data Download; Editor Image Export; Backup create; and Backup restore. Global
catalog, Employee create/delete, model, and View-create permissions SHALL accept only `all`.
Editor-system read, custom View read/update/delete, Calendar read, Data Download, and Editor Image
Export SHALL also accept only `all`, because their records are already reduced by scoped Employee,
Unit, and resource access before those surfaces consume them.
User, role, access-administration, audit management, Backup and Restore SHALL remain Super-Administrator-only. Direct and role grants for Backup or Restore MUST be removed on migration and rejected by Administration, PostgreSQL and Restore.

#### Scenario: Reject an invalid scoped grant
- **WHEN** a role or direct grant assigns a relationship scope to a global-only permission
- **THEN** the grant is rejected atomically
