# Privacy and data safety

## Data boundary

Org Tools is self-hosted. Application requests use the configured same-origin server.
PostgreSQL and the backup directory are deployment-owned. The runtime has no telemetry, analytics
SDK, remote logging, remote fonts, or remote image fetches. Reverse proxies must keep
PostgreSQL private and expose only the application over HTTPS.

The browser does not persist organization snapshots in cookies, local storage, IndexedDB, Cache
Storage, service workers, or browser files. A session cookie contains only an opaque random token.
Theme and locale are the only non-sensitive browser preferences outside PostgreSQL.

The public product tour is independent of the application. Its language and appearance
controls save explicit choices under `org-tools-site-language` and `org-tools-site-theme`
on the site origin. With storage unavailable, choices last for the current page. The tour
uses local assets and fictional examples and makes no requests to an installation.

OIDC sign-in or explicit account linking redirects the browser to the configured issuer. Only
these actions permit discovery, code exchange, key retrieval and optional Authelia UserInfo. No local password, organization data or session
is sent. Verified email and subject identify the applicant, given and family names can initialize a
card, and group claims are ignored. Raw tokens are discarded. Only Super
Administrators can view pending requests. Rejection deletes the request and any stored password hash.
The browser receives preset names and local logos. Only the owner sees their connection status.
The profile API omits provider subjects, client IDs, configuration and provider secrets. Encrypted Backup retains
identity links and excludes provider credentials and transient login state.

The authenticator setup key and QR code are shown locally only during enrollment.
The QR renderer makes no network requests. Plaintext recovery codes appear only in the
issuance response and its one-time display. Backups and audit exclude codes and digests. Existing keys are never
returned. Authenticator seeds stay encrypted in the installation database. Audit omits the keys,
codes and passwords. No remote service checks passwords or generates codes. Backups omit the
seeds and the administrator factor policy. Restore retains the destination requirement, removes
old registrations and requires fresh enrollment on sign-in when enforcement is active. On a new
installation enable the requirement explicitly after Restore.

## Access boundary

Authorization is enforced before serialization and again before mutation. UI visibility is a
convenience, not a security control. Unavailable fields and resources are omitted rather than
replaced with `null`; guessed inaccessible IDs receive the same response as unknown IDs. Search,
filters, counts, Calendar, labels, Download, and image export consume the same filtered projection.
A readable Template may intentionally render data derived from hidden inputs. Review its
audience before granting access. Each result requires access to that Template for that Employee.

Audit records actor, action, result, targets, time, and correlation ID. Passwords, setup/session/
CSRF tokens, backup passphrases, and hidden values never enter audit or application logs.
Organization events contain up to 100 target IDs per operation, with no before/after payload.
Export authorizations record the account and operation without document content.
Only Super Administrators can query audit history. Actor labels use the current directory.
Changing an account name or email changes that label. The event retains the original account ID.
A failed login does not establish who attempted to use that account.

The local journal retains administrative account and permission changes, provider settings,
registration decisions, Backup, Restore and local recovery across snapshot replacement.
It stores actor and target identifiers without copying names or addresses. A restored directory
may lack an actor, in which case Audit shows the UUID. Terminal recovery identifies a local
operator and records the affected account separately. Journal entries persist in PostgreSQL
for the life of the installation. Plan storage accordingly.

Browser responses deny framing, suppress referrers and MIME sniffing, restrict browser capabilities,
isolate opener/resource contexts, and allow scripts, styles, fonts, images, connections, and workers
only from the application plus the bounded `data:`/`blob:` uses required for embedded media and
explicit local file output.

## Local files

Only Super Administrators can review and submit employee JSON. Parsing, mapping and duplicate
checks run in the dialog. Closing it discards the draft and its matching rule. Rule groups
reference field IDs. The server rejects unknown, computed and photo fields as match
criteria. A shared email outside the chosen rule never authorizes an update.
Only selected rows and mapped values
are submitted with the import settings and revision numbers. The server repeats validation
and records the actor, operation and affected IDs without copying source records into audit.

Employee avatars remain bounded embedded PNG, JPEG, or WebP data URLs. A compact save may
reuse a photo only on the same visible Employee at matching organization and security revisions.
The response checks the new projection before confirming reuse. A missing or unreadable field
cannot be filled from a previous snapshot. There is no public photo endpoint.

Markdown does not execute
HTML or load images. Safe explicit links require user action and use referrer protections.

PostgreSQL data and encrypted recovery backups live at absolute external paths configured by
`ORG_TOOLS_POSTGRES_DATA_PATH` and `ORG_TOOLS_BACKUP_PATH`. `.env`, database data, dumps, and backups
are ignored and rejected by publication checks. CI uses disposable paths and never uploads them.
Local changed-path validation also uses a dedicated Compose project with temporary PostgreSQL and
Backup bind directories. Browser fixtures and authentication tests never connect to the configured
development database, and cleanup removes the temporary data after the run.

## Outputs and backups

Tab modules and editor typography load on demand from the same origin. Opening a tab never requires an external font or asset service.

Data Download and Editor PNG export are explicit actions and contain only the caller's authorized
projection. Spreadsheet-like text is escaped where the output format requires it.

A Super Administrator may explicitly render an Editor PNG with another active account as the
access subject. This does not impersonate that account: the server returns only its authorized
View projection, omits grants, policies, UI state, sessions, administration data, and every hidden
resource or field value, and records the acting administrator plus subject and export root in
audit. The selected subject is transient and resets to the administrator on every dialog open.
Tag-image exclusions and the Hide Staffing Slots preference belong to the acting account's UI
state. The server removes inaccessible or deleted Tag IDs from the projected preference, and the
selector is built only from the chosen export subject's already-authorized Tag catalog. Hidden Tag
definitions or values are therefore never needed to render the selector or image.

Complete Backup and Restore require the Super Administrator role and current-password
reauthentication. It includes password hashes, roles, grants, ACL, UI states, and portable audit events so recovery
is complete, but excludes live sessions, CSRF, setup token, and rate-limit buckets. AES-256-GCM
detects tampering; the passphrase is never stored. Restore creates a timestamped encrypted recovery
copy before its atomic replacement and then revokes all sessions.

## Publication

The tracked worktree, Docker exclusion contract, production build, image filesystem, and image history are
scanned for `.env`, credentials, database files, dumps, backups, generated reports, and real
organization data. The locked dependency graph is audited during validation, and dead files or
dependencies fail the hygiene gate. Public fixtures use fictional names, `example.test`, reserved
phone numbers, and embedded assets. GHCR images contain only production code and local assets.

Unit tests check literal email domains in test sources and screenshot fixtures. Failures identify
the file without printing contact values. Contributors also review rendered examples, media
metadata, and Git attribution. These conventions apply to published examples. Deployments can
use their own contact domains.

## Read-only employee sources

A Super Administrator can check a saved source explicitly. Only the server contacts
that approved OData service. It sends the dedicated service credential and protocol
queries. It never forwards local sessions, user passwords or organization data.
Neither redirects nor links returned by the service select request destinations.

## Employee source credentials

Super Administrators alone can manage source settings. A separate sealing context
binds each password to its installation, connection ID, user and service root.
Passwords never enter responses, history or backups. Source settings and run history
are installation-specific and cleared by Restore. Recreate connections explicitly.

Employee projections request only the documented directory and assignment fields.
Payroll amounts, government identifiers and arbitrary extensions are outside the
projection. Checking a connection reads metadata only.

Only a Super Administrator can request field samples or the review of incoming
employee changes. Scheduling reads an explicitly approved source. A scheduled action
has a system actor. Local person links, field rules and activity counts stay outside
backups. The integration does not retain raw responses or log field values.

Employment checkpoints contain job references, an assignment digest and an end
marker. Suspended bindings prevent enrollment activation. Administrators must handle
privileged accounts and reactivation independently. Removing the source removes
its enrollment guard but does not enable any disabled account.

The team switch delegates canonical membership and explicit leader selection to a
trusted HR source. Those assignments can grant or revoke manager access. The worker
never infers leadership from display text or changes role grants. Ownership mappings
are installation-local and cleared on Restore.
