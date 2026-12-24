# authorization-and-access-control Specification

## Purpose
Define server-enforced roles, additive permission grants, Manager scopes, resource policies,
least-data authorized projections, and Super Administrator invariants.
## Requirements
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

### Requirement: Manager scope follows only system-View leadership
`managedDirect` and `managedSubtree` SHALL derive from boss assignments in the system View and SHALL
be intersected with the account's granted permissions. A boss assignment SHALL NOT change the
account role. Branch mutations SHALL authorize every source and destination against the graph before
the mutation, deduplicating overlapping branches.

#### Scenario: An account has no managed Unit
- **WHEN** an account with a managed operation grant manages no system Unit
- **THEN** its Manager-scoped mutations are denied while its read access remains available

#### Scenario: Reparent a branch safely
- **WHEN** an Employee attempts to reparent a Unit whose source or destination lies outside the managed subtree
- **THEN** the entire reparent command is rejected without changing structure or scope

### Requirement: Resource policies constrain fields and resources
Built-in and custom Employee fields, Tags, Units, Staffing Slots, and Views SHALL have
validated read and write audiences composed of applicable relationships and individual accounts.
For readable resources, the write audience SHALL suffice for ordinary edits. Separate structural,
creation, deletion and export operations SHALL still require their individual permissions. Unit policies
SHALL inherit to descendants, descendants SHALL NOT widen their parent, and Staffing Slots SHALL
inherit and MAY narrow their Unit policy.

#### Scenario: Determine the applicable row
- **WHEN** a target has multiple memberships
- **THEN** a field or Tag uses self first, then direct leadership of any system membership, then colleagues
- **AND** Units and Slots use their Unit leader first, then members, then others, while Views use all Employees

#### Scenario: Narrow an inherited Unit policy
- **WHEN** an authorized Unit editor saves a child policy contained by its parent policy
- **THEN** the child and its inherited resources use the narrower audience

#### Scenario: Attempt to widen a child
- **WHEN** a submitted child or Staffing Slot policy includes an audience outside its inherited parent
- **THEN** the policy update is rejected and no access changes

### Requirement: Defaults are safe and deterministic
Built-in Employee fields and existing Tags SHALL initially be readable by authenticated users.
Existing custom fields and custom Views SHALL initially be Super-Administrator-only. Existing Units
SHALL initially be readable by authenticated users and all resources SHALL default to administrator-only edits. New Unit and Slot policies SHALL inherit their parent. New custom Views SHALL initially
include their creator and Super Administrators as readers.

#### Scenario: Convert existing organization access
- **WHEN** the immediately preceding organization is converted
- **THEN** open reads remain open, individual readers remain, role readers become named users, managed reads narrow to direct leadership and every resource starts with administrator-only edits

### Requirement: Restrictive Tags can hide Employees without hiding self
The application SHALL support `hideEmployeesWhenUnread` on a Tag policy. If an account cannot read any such assigned Tag,
the tagged Employee SHALL be absent from that account's projection. The account's own Employee SHALL
remain present while the unread Tag and other unread fields are omitted.

#### Scenario: View another restricted Employee
- **WHEN** an Employee has an unread restrictive Tag and is not the current account's Employee
- **THEN** the Employee, assignments, counts, search results, events, and output records are absent

#### Scenario: View self with a restricted Tag
- **WHEN** the current account's Employee has an unread restrictive Tag
- **THEN** the self card remains while the Tag and its derived values are absent

### Requirement: Authorized projections contain no inaccessible information
The server SHALL apply access before building API objects, search indexes, filters, counts, Calendar
events, Editor geometry, accessible names, Data Download, or PNG input. Inaccessible properties SHALL
be omitted rather than set to null. Template values MAY use complete server data but SHALL expose
only their rendered authorized result. Unknown and inaccessible identifiers SHALL use
non-enumerating responses.

#### Scenario: Request an inaccessible resource directly
- **WHEN** an account requests a guessed inaccessible identifier through any route or command
- **THEN** the response does not reveal whether the identifier exists and no hidden value enters logs or payloads

#### Scenario: Render an authorized image
- **WHEN** an account exports an Editor image
- **THEN** layout and drawing receive only visible Units, Employees, Slots, fields, Tags, counts, and labels

### Requirement: Administration exposes users, roles, access, and audit safely
Only a Super Administrator SHALL see or use Administration. Users SHALL support creation, linking,
role assignment, direct grants, temporary reset, session revoke, deactivation, promotion, and
demotion. Roles SHALL expose the two immutable roles. Individual operations SHALL use localized labels. Access SHALL edit supported
resource policies. Audit SHALL provide indexed filters and bounded pagination without secret values.

#### Scenario: Ordinary account opens Administration
- **WHEN** a non-Super-Administrator navigates to or directly calls an Administration route
- **THEN** no Administration metadata or organization security data is returned

#### Scenario: Update a resource policy
- **WHEN** an authorized resource editor saves a policy within its inherited boundary
- **THEN** the policy, security revision, affected projections, sessions, and audit update atomically

#### Scenario: Submit a localized grant
- **WHEN** a Super Administrator selects an individual operation
- **THEN** the server receives and validates the unchanged `Permission` and `PermissionScope` identifiers

### Requirement: Alternate image-export access is reserved to Super Administrator
The permission registry SHALL contain a global `editorImageExport.exportAs` permission. The
immutable Super Administrator bypass SHALL satisfy it, while role grants, direct grants,
Administration commands, Backup input, and PostgreSQL constraints MUST reject storing that
permission for any account or role.

#### Scenario: Super Administrator requests another account's export projection
- **WHEN** a Super Administrator with image-export access selects an active account
- **THEN** the server authorizes an export-only projection using the selected account's exact role, direct grants, Employee relation, Manager relations, and resource policies

#### Scenario: Attempt to grant export-as
- **WHEN** an Administration or Restore request includes `editorImageExport.exportAs` in a role or direct grant
- **THEN** the complete request is rejected without changing access data

### Requirement: Export subjects are active accounts
The export-as API SHALL accept only an active real account as its access subject. Unknown,
disabled, and inaccessible subject identifiers MUST return the same unavailable-resource response,
and the target's own image-export permission MUST NOT affect the acting Super Administrator's
export.

#### Scenario: Select a disabled or guessed account
- **WHEN** the actor submits a disabled or unknown account ID
- **THEN** the response does not distinguish the cases and no projection is returned

#### Scenario: Select a viewer without export permission
- **WHEN** the acting Super Administrator selects an active viewer who cannot independently export images
- **THEN** the output uses that viewer's read model while the action remains authorized and attributed to the Super Administrator

### Requirement: Administration grants have deterministic order
Administration account and role read models SHALL return permission grants ordered by permission and scope so equivalent PostgreSQL contents produce the same API and visual presentation across clean instances.

#### Scenario: Equivalent grant sets from clean databases
- **WHEN** two clean instances contain the same role or account grant set
- **THEN** their Administration responses and rendered grant order are identical

### Requirement: PNG content preferences cannot widen the selected subject projection
The Tag selector SHALL contain only Tag definitions present in the currently selected Editor image
export source. The acting account's persisted exclusions MAY further reduce that source but MUST NOT
restore, name, count, or otherwise reveal a Tag, Employee, Unit, Staffing Slot, field, or canvas
attachment absent from the selected subject's authorized projection. No additional permission is
required to reduce image content.

#### Scenario: Export as a restricted account
- **WHEN** a Super Administrator selects an account that cannot read one or more Tags
- **THEN** those Tags are absent from selector options, counts, Preview, Copy, and Save
- **AND** the administrator's session and organization projection remain unchanged

#### Scenario: Project persisted preferences
- **WHEN** persisted exclusions contain a Tag that is no longer readable or no longer exists
- **THEN** the account UI response omits that ID without exposing its label or existence

### Requirement: Super Administrators control admission and federated roles
Only Super Administrators SHALL configure registration and OIDC providers, review requests and change existing roles. Every new password or OIDC registration SHALL receive the Employee role at activation, including pending registrations from before the upgrade. Existing system administrator assignments MUST be preserved on upgrade. Neither provider settings nor claims SHALL assign roles. Provider changes SHALL revoke affected sessions.

#### Scenario: Assign and retain a role
- **WHEN** a Super Administrator assigns a system role to a provisioned user who then signs in again through any provider
- **THEN** that role is retained regardless of the user's group membership

#### Scenario: Reject invalid administration
- **WHEN** a caller lacks authority, submits a role mapping, or a decision conflicts with an existing account
- **THEN** the transaction fails without partial changes

### Requirement: Provider setup is guided and role ownership is stable
Administration SHALL offer custom OIDC and branded provider presets in a dialog with specific instructions, locally bundled logos and a redirect URI. All sign-in methods SHALL preserve the administrator-assigned role and grants.

#### Scenario: Configure a provider
- **WHEN** a Super Administrator selects a product
- **THEN** the dialog displays that product's issuer example, setup steps and relevant defaults without contacting the issuer

#### Scenario: Cancel or reject configuration
- **WHEN** the user cancels the dialog or submits an invalid preset
- **THEN** no provider changes are saved

#### Scenario: Use a second identity
- **WHEN** a user signs in with an extra provider that supplies different groups
- **THEN** the existing profile role remains unchanged

#### Scenario: Access a provisioned profile with hidden email and no supplied names
- **WHEN** the authorized projection omits the only identifying field of one or more Employees
- **THEN** the application loads them by unique UUID without exposing hidden fields and the server still validates complete identities before committing

### Requirement: Review activity by actor across the audit history
Only Super Administrators SHALL query bounded audit pages, newest first in stable order. Audit SHALL
group by day, resolve actors from the current directory, show action and outcome, expose target and
correlation details and support actor, result, date and text filters across the full retained history.

#### Scenario: Verify changes
- **WHEN** an account changes organization resources
- **THEN** the same transaction records the actor, correlation and resource actions without field values

#### Scenario: Request an output
- **WHEN** an account asks to copy or save an image or data download
- **THEN** the server SHALL check the corresponding operation permission and audit the decision without content or claims about local completion

#### Scenario: Recover a failed history request
- **WHEN** Administration cannot load its audit section
- **THEN** the UI offers a retry and distinguishes the failure from empty results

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
show the selected context and distinguish read and write audiences and the inherited boundary. It SHALL show applicable relationship rows, locked full administrator access and named users without a scope selector.

#### Scenario: Select and edit
- **WHEN** a Super Administrator selects a resource and edits its audiences
- **THEN** only an explicit save changes that resource and cancelling restores its stored settings

#### Scenario: Reject invalid access
- **WHEN** a submitted policy exceeds its read or inherited boundary
- **THEN** the editor reports failure and the complete stored policy remains unchanged

### Requirement: Apply scoped checks to derived values and nested writes
The server SHALL check each Employee's template output against that Employee's field audience and
omit concealed Unit IDs from browser management scopes. Projected edits SHALL preserve concealed
values and require operation grants for structural changes and write audiences for edits for nested changes.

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

### Requirement: One transaction boundary for Administration
Administration SHALL dispatch decoded commands to typed account, policy or enrollment handlers under the same authenticated transaction. The service SHALL write one audit record for the command itself and increment the security revision once per successful command. Distinct effects such as account activation MAY produce separate audit records.

#### Scenario: Record a command
- **WHEN** a handler creates an account or decides a registration
- **THEN** the audit uses the resulting account ID or review decision, excludes credentials and commits with the security marker

#### Scenario: Fail the command
- **WHEN** the session is invalid or a handler, audit insert or revision update fails
- **THEN** the entire command rolls back and no temporary password is returned

### Requirement: One owner for Administration requests
A mounted Administration tab SHALL own one account-bound directory snapshot and at most one pending command. Failed edits SHALL keep editable input available. Command success and a subsequent refresh failure SHALL be distinguishable.

#### Scenario: Command rejected
- **WHEN** the server rejects a role or grant change
- **THEN** the form stays open for correction and the user sees an error

#### Scenario: Refresh fails after success
- **WHEN** a successful command is followed by a failed directory read
- **THEN** the client allows a read retry without resubmitting the command or losing its one-time result

#### Scenario: Tab replaced
- **WHEN** an earlier request resolves after its owner has been disposed
- **THEN** the result cannot repopulate the current directory or update its busy state

### Requirement: Employment-based access suspension
A configured verified final termination SHALL disable the linked ordinary account and revoke sessions in the same transaction. Super Administrators SHALL be protected. Rehire SHALL NOT grant access automatically.

#### Scenario: Last employment ends
- **WHEN** a confirmed final termination becomes effective and its policy permits application
- **THEN** the ordinary account is disabled and sessions are revoked without removing the employee

#### Scenario: Ended binding
- **WHEN** self-enrollment attempts to activate an employee with a suspended binding
- **THEN** no new account is created
