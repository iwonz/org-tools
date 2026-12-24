# Usage

## Start and first account

Create `.env` and external storage with `./bin/org-tools env init`, then run
`./bin/org-tools up`. Open the exact `ORG_TOOLS_PUBLIC_ORIGIN`. On an empty installation, enter the
setup token from `.env`, an email, and a password of 8–128 Unicode code points. This one-time form
creates the first Super Administrator. Later visits show email/password sign in. The same bounds
apply to registration, setting a password after OIDC sign-in and password changes. New passwords
are also checked against a short local list of common values. Existing passwords still work.

On Linux, the PostgreSQL 18 image changes user before opening its nested cluster. The generated
`~/.org-tools` parent is private (`0700`). Only the mount root `~/.org-tools/postgres` grants
traversal (`0711`). If an older default installation reports `Permission denied` for
`/var/lib/postgresql/18`, verify the parent is private and the configured mount is the default.
Run `chmod 711 "$HOME/.org-tools/postgres"` on that directory alone and restart the stack.
Keep the cluster itself at `0700`. For custom storage, grant the database user search permission
on the mount root according to the host's access policy. Initialization preserves existing storage.

Sign-in remains valid for 31 days by default. Set `ORG_TOOLS_SESSION_DAYS` in `.env` to a
whole number from 1 to 31 to change the lifetime of newly issued sessions after restart.
Activity does not extend that fixed period. Sign-out, account
deactivation, an administrative password reset or session revocation, and Restore end affected
sessions immediately. After an upgrade, the next successful authenticated request aligns an older
browser cookie with the remaining fixed lifetime, so another sign-in is not required. A temporary
password always opens a mandatory password-change form before organization data becomes available.
The account menu opens sign-in methods, changes the current password or signs out. For a Super
Administrator it also opens Administration.

### Two-step verification

1. As a Super Administrator open **Account menu → Sign-in methods → Two-step verification**.
   Confirm your current password. Scan the QR code in your authenticator or enter the
   time-based key manually. Confirm a six-digit code within five minutes. Store the eight
   recovery codes offline in a safe place before closing the list. They are shown only once.
   Registering a device leaves the installation policy unchanged.
2. To require a code after password or OIDC sign-in choose **Require codes for all Super
   Administrators**. Enter your password and a fresh code. Wait for the next code if you have
   just used one. This signs out all other administrator sessions. Other administrators will
   need their current local password to register on their next sign-in. Employees are unaffected.
3. To turn off the requirement choose **Stop requiring codes**, then confirm your password
   and a fresh code. With enforcement off, you can remove your own authenticator.
4. If your device is unavailable, choose **Use a recovery code** after primary sign-in.
   Each code works once. Keep the unused codes private. To replace the entire list or add
   codes for an existing authenticator, choose **Generate new recovery codes** and confirm
   with the current password and a fresh authenticator code. This invalidates the old list.
5. For a permanently lost device, use `just reset-super-admin-password` in a trusted terminal. Local
   recovery also removes that account's factor. Sign in with the temporary password, enroll again
   if required and change the temporary password. A normal password reset preserves the factor.

Use synchronized clocks on the server and device. The challenge expires after five minutes.
Eight failed attempts within 15 minutes trigger a 15-minute pause.

### Sealing key rotation

New installations generate `ORG_TOOLS_SEALING_KEY` independently of the database credential.
Keep a protected copy with the deployment configuration. Deployments without this setting keep
the existing application database password as their initial sealing key.

To switch keys, stop application writers and keep a recoverable copy of the database and
configuration. In `.env` put the previous sealing key in `ORG_TOOLS_PREVIOUS_SEALING_KEY`
and a new independently generated random key of at least 32 characters in `ORG_TOOLS_SEALING_KEY`.
Use the old application database password as the previous key on first adoption. Run
`just migrate`. If verification fails, the migration rolls back. Correct the keys before
retrying. After success clear the previous key before starting the app with the new configuration.
When the application database password changes, update the existing database connection settings
as well. Portable backups exclude both provider secrets and authenticator keys.

### Sign-in methods

1. Sign in to the existing profile. Open **Account menu → Sign-in methods**. If you first joined
   through OIDC, set an initial password within five minutes of signing in. Sign in again if the
   window has expired. This does not enable password registration for anyone else.
2. Choose **Connect** beside an enabled provider. Confirm your current Org Tools password and
   complete sign-in at the provider using the same verified email shown in the dialog.
3. Repeat for other providers. Each provider can supply one identity for this account. You keep
   your email, password, Employee, permissions and UI preferences. An ordinary sign-in with a
   matching address cannot take over an existing profile.
4. Choose **Disconnect** and confirm your password to remove any connected provider. Changing
   sign-in methods ends your other sessions.

The account retains the same role and direct grants across all sign-in methods. Providers
authenticate users. A Super Administrator manages their permissions in **Administration → Users**.

## Navigation and access

Your account and role appear above the sidebar navigation. If your linked Employee is visible,
the sidebar shows that name and avatar. Open the account menu to manage sign-in
methods or change your password. Super Administrators can also open Administration here. Use the
footer to switch theme or language, or collapse the desktop sidebar. New accounts start with labels
on desktop. A narrow window always uses the icon rail.

Choose an available workflow directly from the sidebar. **Collapse** switches to icons.
Use the search inside a section to find records.
The server also checks access on each request.

Editor uses the full height of the workspace. The dotted background moves with the viewport.
View controls and search float above the canvas, with history, zoom and drawing tools along the
bottom. Neither the grid nor the controls appear in exported images.

Every account has one of two fixed roles.

- **Super Administrator** has full access. The last active administrator cannot be demoted or disabled.
- **Employee** can read permitted cards, Units, Calendar, the system Editor and permitted custom Views.
  Set resource rules in Access and individual operations in Users.

## Administration

### Users

Create an account by selecting a role and, for non-Super-Administrators, one Employee whose email
matches the account email. One Employee maps to at most one account. The generated temporary
password appears once. Edit a user to change role and direct grants, reset the password, revoke
sessions, or deactivate access. Accounts remain as reserved audit identities rather than being
physically deleted.

Changing a linked email requires the administrator's current password. The account and Employee
email change atomically and other sessions for that account are revoked.

### Registration

In **Administration → Registration**, a Super Administrator can enable **Allow password
registration** (off by default). This controls self-service signup only. Existing users, explicit
account creation, local recovery and initial setup remain available. The separate approval switch
starts on and covers both new password users and first-time OIDC users.

Review **Pending registrations** and independently verify the identity of each password applicant.
Org Tools does not send email or check mailbox ownership. Approve to activate or reject to remove
the request. Pending users have no access. Changing the switches leaves existing requests pending.
After approval, the applicant signs in again. Activation links the unclaimed Employee with the same
normalized email or creates a card with the supplied names and email. Existing accounts are never
merged automatically. Both registration methods grant the Employee role. Select **Users → Edit** to
change the role after activation. Set a local password before promoting an account to Super
Administrator to keep local recovery available.

The role migration preserves credentials, identity links and individual grants. Existing Manager
and custom accounts become Employees. Old role-specific operations disappear. Existing sessions
end. Role-based readers become named readers. Subtree audiences narrow to direct managers.
All resource edits start restricted to administrators. Review these rules after upgrading.
Restore older Backups on the corresponding release before migrating that database.

**Turning off approval while password registration is open lets anyone who can reach the site
read Employee-visible data.** An unverified signup cannot claim an existing card in this mode.
Enable review and ask the person to reapply or create the account yourself.

### Configure an OIDC provider

1. In **Administration → Registration**, select **Add OIDC provider**. Choose a preset from
   the table below. Copy the redirect URI from the dialog to the new client before saving.
   Each draft has its own callback. Cancelling discards that URI.
2. Register a confidential web client with a trusted issuer. Use authorization code flow,
   S256 PKCE, fragment response mode and client secret Basic authentication. Choose RS256
   for ID tokens or ES384 for the Logto preset. Use HTTPS discovery with all endpoints on
   the issuer origin. Enter the name, exact issuer URL and client ID. The issuer is fixed
   after creation.
3. Configure the ID token to include a stable subject, email and boolean `email_verified: true`.
   Given and family names are optional. Org Tools requests `openid email profile`.
   Additional scopes are space-separated. No group claim is required. Control who can use
   this application at the issuer, especially when registration approval is off.
4. Enter the client secret, enable the provider and save. Test in a private window.
   Keep a local Super Administrator available. Saving changes signs out that provider's users.
   Disable a provider to block that method. Delete it only when no requests or accounts refer to it.

| Preset | Setup details |
| --- | --- |
| [Authentik](https://docs.goauthentik.io/add-secure-apps/providers/oauth2/) | Use the per-application issuer ending in `/application/o/<slug>/`, a signing key, strict redirect matching and a [verified email mapping](https://docs.goauthentik.io/add-secure-apps/providers/oauth2/verify-email-address/). |
| [Authelia](https://www.authelia.com/configuration/identity-providers/openid-connect/clients/) | Allow `fragment` in `response_modes`. Store the secret hash in Authelia and the original secret here. Missing profile claims can come from [UserInfo](https://www.authelia.com/integration/openid-connect/openid-connect-1.0-claims/) with the same subject. |
| [Logto](https://docs.logto.io/quick-starts/go) | Create a Traditional Web app, use the `/oidc` issuer and ES384. Enable email verification. |
| [Keycloak](https://www.keycloak.org/docs/latest/server_admin/index.html) | Create an OIDC client in the realm, enable client authentication, standard flow and email verification. |
| [Auth0](https://auth0.com/docs/get-started/applications/application-settings) | Use a Regular Web Application with Basic client authentication and an exact allowed callback URL. |
| Custom OIDC | Use the exact issuer from the discovery document and the claims described above. |

Access granted directly by administrators remains in effect. Changes at the issuer between
sign-ins do not end local sessions. Deactivate the account locally to block all sign-in methods.
A changed email must be reconciled by a Super Administrator. Rotate the client secret by entering
a replacement. Re-enter it after changing the application database password or restoring a Backup.

### Roles

Review both system roles and their account counts here. Change assignments under **Users**.
Additional operations include creation, deletion, team restructuring and filtered outputs.
New operations apply across the installation subject to resource boundaries. Existing individual
limits remain in effect until removed. Review the displayed limits before revoking a grant.

### Access

Choose **Employee fields**, **Tags**, **Units**, **Staffing slots** or **Views**. Search within
the selected category. Unit and slot entries include their View and parent when present.
A shield marks a saved policy. Selecting a resource shows its own rules or its inherited defaults.

Select **Write** to enable editing and reading. Clearing **Read** clears the matching edit.
Each resource uses one relationship row per account and any additional named users.

| Resource | Relationship rows in order of precedence |
| --- | --- |
| Employee field or Tag | Employee on their own card, direct manager in any system Unit, other colleagues |
| Unit or staffing slot | Unit leader, Unit members, remaining colleagues |
| View | All Employees |

A manager can edit a direct report's phone as soon as **Direct manager → Write** is saved
on Phone. The manager's own card follows the Employee row. Administrators always have full
access. Named permissions add to the applicable row. Use **Save** or **Cancel** before switching
resources. Child Units and slots inherit access and may narrow their parent's boundary.
Narrow children before restricting a parent. A rejected save leaves stored access unchanged.

Custom fields and migrated custom Views are closed to ordinary roles until configured. Existing
built-in fields, Tags, Units, slots, and the system View begin visible to authenticated users. A Tag
can hide every Employee carrying it from accounts that cannot read that Tag. The account's own
Employee remains visible, with restricted values removed.

### Audit

Events appear newest first in groups by UTC day. Combine the account, action, result and date
filters. Search for an email address, action code, account ID, target ID or correlation ID.
Open a row for its recorded identifiers. **Reset** returns to the newest events.

An account shows its current name and email where available. For unsuccessful sign-ins the
recorded account identifies the attempted login only. Events without a recorded account remain
unattributed. Organization saves identify affected resource types and operations. Follow the correlation
ID to related actions. Exports record permission to copy or save. Local file creation and clipboard
completion are outside the server's visibility. Use **Retry** if the history request fails.

### Backup and Restore

Only Super Administrators can create or restore complete Backups. They contain data outside
ordinary viewing policies. The upgrade withdraws both delegated transfer permissions, ends the
affected sessions and retains other individual grants. Take a tested Backup before upgrading.
Use the matching release for older Backups and migrate the recovered database afterwards.

Allow room for a maximum 512 MiB encrypted file and 4,100 bytes of framing at the reverse proxy.
Both outgoing and recovery Backups must pass the same validation as Restore, including the
uncompressed size and one million audit row bounds. Monitor capacity before reaching either
limit. If validation fails, keep the last known good copy and resolve capacity before retrying.
The application never truncates history to fit. Test recovery in a disposable installation.

Enter the current administrator password and a passphrase of 15–128 Unicode code points to create
an encrypted `.org-tools-backup`. It includes organization, account password hashes, roles, grants,
policies, per-account UI, and portable audit history. The local administrative journal stays on
this installation across Restore and is excluded from the file. The file includes provider settings,
identity links, registration policy and pending requests. It excludes client secrets, sign-in flows,
sessions, CSRF, setup token and rate-limit state. Restored providers start disabled.

Restore requires the same reauthentication and passphrase. Org Tools decrypts and validates the
whole candidate before mutation, verifies references and an active Super Administrator, creates an
encrypted timestamped recovery Backup, applies one transaction, and signs out every account.

## Employees and model

Employees keep stable UUIDs. Access rules control edits to fields and Tag assignments on existing
cards. Creation, deletion, Unit assignments, model changes and Tag catalog operations require
separate permissions. A linked
Employee cannot be deleted. The linked account email is Administration-only. An Employee may
remain in the global catalog without a Unit assignment. Clearing every assignment in an Employee
form removes membership only from that form's system or custom View and leaves other Views intact.
In the Tag catalog, click a Tag identity to select it, then use Ctrl on Windows/Linux or Command on
macOS while clicking other identities to build a selection. Drag any selected Tag's leading handle
to move the complete selection as one ordered block; dragging an unselected Tag keeps the existing
single-Tag behavior.

Custom Value fields support scalar and multi-value text, number, flag, date, and options. Composite
fields contain typed subfields with exactly one required unique primary key. Template fields derive
values with local formatting and hashes. Hidden source fields remain on the server; visible Template
results are computed there.

The Display tab configures four Employee card formats and line gaps. Formats support token
suggestions with `@`, inline Markdown, authored lines, semantic Tag chips, and assignment chips.
Changes apply immediately and each format has an independent Reset.

### Import employees from JSON

As a Super Administrator, open **Employees → Import JSON**. Choose a local file or paste a
nonempty array of objects and click **Preview**. The limits are 10 MiB, 20,000 rows and 100
distinct top-level keys across the array.

```json
[
  {"first_name": "Alex", "mail": "alex@example.test", "phone": "+1 202 555-0110"},
  {"first_name": "Noa", "mail": "noa@example.test", "birthday": "1994-03-18"}
]
```

1. Under **Match fields**, choose the JSON key beside each Employee field. For this example,
   select `mail` beside **Email**. Check the sample values and the count of mapped keys.
   Use **Custom fields** to review your own fields. The app suggests known keys and unambiguous
   custom field names. Each JSON key can be used once. Leave unwanted fields on **Skip**.
   New cards need a name, username or email and all required custom fields marked with an asterisk.
2. Under **Duplicate checks**, keep **Standard matching** to compare nonempty email addresses
   or the combination of first name, last name and email. Choose another preset or **Custom rule**
   to control which fields identify a card. The first eligible row in the file takes precedence.
3. Existing cards are skipped by default. Enable **Update existing employees** to see old
   and new values side by side. A row must match one card unambiguously. Missing and empty
   values preserve existing data. A supplied list replaces the whole field, including Tags.
   Existing email addresses cannot be replaced here. Unchanged rows, conflicting matches
   and later duplicates stay disabled with a reason.
4. Check the totals and select individual rows. **Select all** and **Deselect all** apply
   across all pages. **Import selected** saves the entire selection together. If the
   directory changes, review the refreshed preview before confirming again.

For example, choose **Email**, then use **+ OR** to start a group with **Last name**.
Use **+ AND** in that group to add **Phone**. A matching email is sufficient. Otherwise
the same card must match both last name and phone. Different groups pointing to different
cards block the row. An email or identity already in use outside your rule also blocks the
row, even when updates are enabled. The preview explains each decision.

Combine up to eight alternatives of eight fields each. A group with any missing or empty
value cannot match. At least one group must be complete. Zero and false count as values.
Text comparisons ignore case, leading and trailing whitespace and repeated spaces. Phone
numbers compare digits. Lists compare their complete contents regardless of order.
You can match on built-in and writable custom fields, including composites. Photos and
computed fields cannot identify a match. Closing the dialog discards the rule.

Use strings for phone numbers and text, JSON numbers and booleans for typed fields, and
`YYYY-MM-DD` or `DD.MM.YYYY` for birthdays and custom dates. Use existing option labels or IDs,
arrays for multiple values and arrays of objects keyed by subfield name or ID for composites.
Tags accept existing labels or objects such as `{"label":"Mentor","date":"2026-03-18"}`.
Template fields are calculated. Import preserves existing IDs, accounts and team memberships.
New cards have no account or manual assignment.

## Units and Editor

The Units section edits the canonical system hierarchy. Custom Editor Views contain isolated Unit
documents and geometry while Employees, fields, and Tags stay global. Manager access to Employee cards follows
the system View. Unit and slot access follows the team in the selected View.
Creating a View selects it immediately. Once the save completes, other idle tabs of the same
account follow that selection and reopening the Editor restores it.

The Editor supports Units, Employees, staffing slots, arrows, text, stickers, layout, selection,
clipboard, distribution mode, and PNG export. Staffing slots belong to one View-local Unit and do
not count as Employees. DOM and PNG share geometry, card formats, Tag layout, colors, bounds, and
anchors. Image export contains only visible resources and requires its explicit permission.

In **View settings**, select Tags under **Exclude employees by tag** to hide matching Employees
from team rows and direct and descendant headcounts in this View and its PNG. Any selected Tag
matches. Clear a Tag to show Employees who no longer match the filter.

In either PNG dialog, a Super Administrator can choose **Export as** and select an active account.
Preview, Copy, and Save then use that account's role, direct grants, managed branches, and ACL while
the administrator remains signed in. **My access** is restored whenever the dialog opens. If the
account cannot read the current View or scoped Unit, image actions remain unavailable. The choice
does not affect JSON or Template Data Download.

**Tags in image** searches the selected access subject's visible Tag catalog. It supports selecting
or clearing the complete catalog independently of the current search and then toggling individual
Tags. The account stores exclusions, so newly created visible Tags appear automatically. **Hide
Staffing Slots** removes Slot rows, Tags, counters, dependent Canvas attachments, and affected
geometry. These two preferences are shared by full-View and scoped Unit image export and update the
preview immediately.

## Calendar and Data Download

Calendar contains only visible Employees, birthdays, dated Tags, and composite dates. Hidden fields,
Tags, Employees, and Units do not contribute events or counts.

Data Download supports authorized structured JSON and Template text. It can select visible fields,
Tags, and Unit values, remove empty lines, and retain unique lines. Every preview, counter, Copy,
and Save uses the same filtered projection. Use Backup and Restore for complete recovery.

## Operations

With [just](validation.md#development) installed, `just init`, `just up`, `just logs` and `just down`
run the same launcher commands used here.

`./bin/org-tools logs` follows service logs and `./bin/org-tools down` stops containers without
deleting external data. Update `ORG_TOOLS_IMAGE` or pull the current tag, then run
`./bin/org-tools up`; migrations complete before the app starts. If migration readiness fails, the
app remains unavailable until the schema issue is resolved.

Use `./bin/org-tools reset-super-admin-password` from a trusted local TTY when the administrator
password is lost. Enter the active Super Administrator's email. The command revokes all sessions
for that account, records the operator action, then displays a generated temporary password once.
Keep the terminal private and disable recording. Sign in with the temporary password and choose
a different password to continue. If the terminal disconnects, repeat the recovery procedure.

## Employee integrations

In **Administration → Integrations**, a Super Administrator can prepare up to 20
independent 1C connections. Select the application, name the source and enter the
HTTPS service root ending in `/odata/standard.odata`. For a self-hosted base ask its
operator to publish OData on the private network. For 1C Fresh use the application URL
without a language suffix and append the service path. In the automatic REST service
settings expose only the objects required by the integration to a read-only service user.

Choose manual operation or a polling interval. Saving pauses the connection.
The service URL and user are fixed for a connection. To change either, create a new
connection. Keep the password blank on edit to retain it. Deleting a connection
leaves employee cards intact. After Restore configure sources again.

### Check an OData connection

The deployment operator sets `ORG_TOOLS_1C_ROOTS` to a comma-separated list of
approved HTTPS service URLs including `/odata/standard.odata`. The default list
is empty. Reload the application configuration after editing. Choose **Check connection**
on a saved card. The activity log distinguishes a disallowed endpoint from an unreadable
publication. Collection counts only establish metadata availability.

In development run `just dev-1c` beside `just dev` and use
`http://org-tools-onec:8181/zup/odata/standard.odata` without credentials.
Use `erp` or `accounting` for the other profiles. Production rejects these HTTP roots.

### Interpret connection results

The experimental Payroll and HR, ERP and Accounting profiles support standard OData
publications with employee and individual catalogs joined by stable references.
Automatic detection uses a unique compatible register. Choose a specific profile to
narrow the search. **Directory only** means no reliable employment transitions.
**Employment history available** requires an employee reference, event type and period.
An unsupported publication needs additional objects or an adapter for that edition.

Actual editions, access rights and customizations vary. Before enabling any writes
compare a preview with known records in a test base. The simulator covers all three
contracts. It does not certify a live configuration. Composite display names are never
split automatically. Contact details in separate tables require a compatible projection.

### Review and activate employee sync

Open **Review sync** on a saved source. Use the two field tabs and duplicate checks
as in JSON import. Choose fields the source owns. Mapped nonempty values replace local
values when updates are enabled. Blank values preserve local edits. Existing email
changes need Administration. Leave unmapped fields under local control.

Preview creates, changes and skipped rows. A match can establish a link without
changing the card. A conflicting or missing target stays out of the batch. Correct the
source or adjust the rules and preview again. Confirming reads the source again and
requires an unchanged review. Use **Pause sync** before reconfiguration. Manual sources
run once per confirmation. Other sources run on the selected interval after approval.
Regular reviews use stable person references. Deleting a connection releases its links.

### Employment rules

Choose automatic handling, explicit review or ignore for each employment event.
Review mode holds the event on the schedule. Confirming the manual preview accepts
all applicable rows, including those marked for review. Ignored rows stay untouched.
A directory without effective history only offers hiring.

New plans default to automatic hiring, assignment changes and suspension after the
last working day (UTC). Previous plans require review for exits. An additional job
keeps the employee active. Missing records never establish an exit. The worker
retains the card, disables the linked ordinary account and ends sessions. Resolve
administrator exits manually. A return or corrected dismissal defaults to review.
Restore account access explicitly in Administration after checking current grants.

### Delegate team membership to 1C

**Sync teams and managers** is off by default. It requires a department hierarchy
and dated assignments. Enable it only after checking the source and the identities
used to match employees. Check each parent, member, position and manager in the
preview. Confirming changes manager access in the system View. An explicit leader
flag is required to confer manager access. Job titles never imply leadership.

The first run creates separate managed teams even when manual names match. Later
transfers affect only these teams. Custom Views, notes, layout, manual teams and
staffing slots remain local. Pausing, turning off team sync or removing a source
leaves existing teams and permissions in place. Review access before disconnecting.

A held structure leaves all existing team assignments in place. Review skipped rows,
missing jobs or departments, conflicting managers, invalid parents, manual children
and attached canvas objects. A new preview flags manual changes to managed fields
before replacing them. Resolve conflicts or turn off team sync and preview again to
apply cards alone. Scheduled final-exit suspension continues even if teams are held.
