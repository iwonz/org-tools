# Architecture

Org Tools is one Next.js standalone application backed by PostgreSQL.

- `apps/ui` owns UI, same-origin API routes, authentication, authorization, persistence, and SQL
  migrations.
- React and React DOM use the same installed release. Upgrade both packages and their TypeScript
  declarations together so server rendering and client hydration use compatible APIs.
- Radix Dialog, Alert Dialog, Popover and Select share focus and dismissal handlers. Upgrade these
  components together so a nested portal registers with the same focus scope as its parent.
- The UI uses one MobX runtime with matching React bindings. Stores track replacement of viewport
  and settings objects by reference. Shallow collections track membership without recursively
  converting employee and canvas records.
- The sidebar lists authorized destinations directly. Search belongs to individual workflows.
  Authentication screens, the sidebar and the browser tab share the local `/favicon.svg` monogram.
  The editor uses its container width to arrange controls, with a viewport-only dot grid aligned
  to the adaptive document grid. These layers are separate from the exported node layout.
- `packages/types` owns exact organization, UI, account, role, permission, ACL, projection, and
  command contracts.
- `packages/screenshots` owns authenticated production browser tests and the deterministic gallery.
- `compose.yaml` runs PostgreSQL, the owner-credential migration job, backup directory preparation,
  and the restricted non-root web image. `compose.dev.yaml` adds hot reload and a toolbox. The app's
  Next.js output and dependencies use disposable project-scoped volumes so its development lock and
  loaders cannot collide with toolbox installs/builds or another Compose project; toolbox production
  output remains in the checkout for validation. The development app runs pnpm non-interactively so
  its dependency check can reconcile a stale disposable volume after tracked dependency inputs
  change, without touching external PostgreSQL or Backup paths. It retains the base drop-all
  capability policy and adds back only `DAC_OVERRIDE` so Next.js can create ignored type metadata in
  a bind-mounted checkout owned by the host user. The toolbox gives Git process-scoped trust only to
  its fixed `/workspace` checkout so UID-separated Linux runners can execute repository-aware checks.
  The production service receives neither development exception.
- Browser validation reaches Compose services through a local loopback proxy. The proxy owns normal
  HTTP sockets and both ends of upgraded HMR connections, so success and failure cleanup release the
  listening handle deterministically instead of leaving CI processes alive.

## Persistence and concurrency

The host owns the PostgreSQL mount root. The image owns the nested cluster. The generated private
storage parent protects the mount on the host, while the mount grants search permission to the
container user. Both launchers check the final TCP listener before running migrations. The
temporary initialization server accepts Unix socket connections only.

The organization document remains JSONB because Editor operations replace connected structures
atomically. Accounts, roles, grants, sessions, policies, Employee identity, audit, rate limits, UI
state, and server events are normalized tables. Employee identities are updated in the same
transaction as the organization document. The state module compares previous and candidate
Employees by UUID and normalized email under the document lock. Setup, enrollment and
Administration acquire that same lock before resolving new account links. Changed and removed
identities are checked for linked accounts before a bulk replacement of affected rows.
Unchanged identities keep their original timestamps.

Migration 0012 extracts embedded photos into `employee_avatars` by Employee UUID. The foreign
key checks at commit so an email swap can reinsert an identity. The stored JSONB keeps null
photo fields. A single statement reads both parts from the same snapshot. Writers first lock
the singleton, then read, validate, and batch changed photos and deletions in that transaction.
Enrollment and linked email changes can update the stripped document without touching photos.
Backup reassembles the validated document before encryption. Restore separates the photos again.

Numbered SQL migrations carry checksums and run under a PostgreSQL advisory lock. The web process
checks schema readiness but never migrates. Organization commands lock the singleton document with
`SELECT … FOR UPDATE`, require expected organization and security revisions, and publish a bounded
server event after commit. Revision conflicts return the current revisions and make the client
refetch. Per-account UI writes never serialize organization data.

For a single replacement, `organization.edit` carries a collection, position and ID on the
exact authorized baseline. The server expands the edit, runs graph validation, merges limited
projections and checks permissions. It derives the storage position from the complete document.
The reply replaces a projected row on the initiating baseline only if the other rows, their
order and access remain unchanged. Other changes use the full authorized response.

For a single Unit drag by a Super Administrator, `organization.move` accepts only stable View
and Unit positions and IDs, finite coordinates and update timestamps. The transaction locks
the revisions, checks the session and role, updates fixed JSONB paths and records the audit
and server event before commit. Other drag operations use the regular authorization path.

## Module entry points

The architecture graph resolves directory imports against production TypeScript files,
including re-exports through `index.ts` and `index.tsx`. Use `just context editor`,
`just context state` and `just context backup` for ownership and focused checks.

The editor store orchestrates actions and reactions. The shared editor module owns placement,
selection and snapshot operations. Its changes also select state synchronization tests.
Canvas document parsing and its structural guards belong to the shared state module.
The server backup module exposes the transfer service and HTTP body and stream adapters.
Payload validation, archive encoding and transactional database work are private to this module.

## Document validation

`parseOrganizationDocument` normalizes a complete organization or an authorized projection.
The shared state module validates graph references, including live filters, independently of UI
defaults. Combined state parsing reuses those indexes to check editor selections, account filters
and Download references. Projection mode allows redacted identities while retaining UUID and
relationship checks. Browser clipboard and file actions belong to the client output feature.

## Client and server contracts

Shared command and result types live in `packages/types/security.ts` and
`packages/types/administration.ts`. The client state transport binds routes, JSON bodies,
methods and CSRF headers. It preserves conflict status for the synchronization controller
and requires an explicit allow response for output. The server state module decodes the
envelope, leaving the organization graph unknown until complete or projection parsing.
The server access module exposes the Administration service and its strict decoder. Directory
reads, account operations and policy traversal are private to the module. Enrollment retains
provider and registration decisions. The service checks the actor and active session, dispatches
on the command type, then records the outcome and security revision on the same transaction
client. Result credentials never enter the audit payload. Shared tab eligibility controls both
navigation and UI fallback. Each server action still checks its own authorization.

The client access runtime owns the mounted Administration directory. It serializes writes,
discards completions from a previous session or mount and distinguishes a rejected command
from a committed command followed by a failed read. In the latter case only a directory read
can resume editing. Users and Roles live in the access feature. A rejected edit remains open.
One-time results are delivered directly to the requesting form and never enter the snapshot.

The Employees feature loads the JSON dialog on demand. The shared employees module maps
top-level keys to editable destinations, normalizes values and classifies each row. The
dialog displays the inverse mapping for built-in and configured fields. Both the preview
and server resolve typed incoming values against the original directory before inheriting
any omitted values from an existing Employee. Explicit rules are arrays of alternative
groups of field IDs. Every field in a group must match on one card. Only one distinct
target is allowed across all groups. Email and identity uniqueness can veto an edit but
cannot supply an additional target for an explicit rule. The default policy retains
the standard identity checks and the previous command format. The `employee.import`
command carries selected mapped rows, duplicate rules and both
expected revisions. The server reconstructs the changes, assigns UUIDs to new cards and writes
one organization revision. The repository checks the active Super Administrator under the
document lock and records grouped Employee mutations with the same correlation ID. The client
refreshes the authorized session after the server confirms the batch.

## Authentication

The first account is created once using `ORG_TOOLS_SETUP_TOKEN`. The UI and server
enforce account password bounds of 8–128 Unicode code points. Local recovery generates a random
temporary password, revokes sessions and requires a different password before product access. Passwords use Argon2id with an
individual salt (`64 MiB`, `t=3`, `p=1`). Sessions use random 256-bit opaque tokens; PostgreSQL
stores only SHA-256 digests. A product session and its cookie expire together after the fixed lifetime set at
issuance (1–31 days, default 31). Activity leaves the deadline unchanged. Successful authenticated responses reissue an existing cookie only for the session's
remaining fixed lifetime, allowing cookies created before a lifetime migration to align without
becoming sliding. Production uses `__Host-id` with Secure, HttpOnly, SameSite=Strict and Path=/;
localhost development uses a non-Secure development cookie. Sign-out, account deactivation,
administrative reset or revocation, and Restore end affected sessions immediately.

Mutations require JSON except for the binary Restore envelope. All require the exact configured
Origin, `Sec-Fetch-Site: same-origin`, and authenticated writes require a
session-bound CSRF token. Login has normalized-email and instance rate buckets with a
generic credential failure. Security changes increment a separate revision and revoke or refresh
affected sessions.

All routes receive a same-origin Content Security Policy, frame denial, no-referrer policy,
capability restrictions, MIME sniffing protection, cross-origin opener/resource isolation, and no
framework signature header. Development adds only the script evaluation required by the development compiler; the
production policy omits it.

### Administrator sign-in

The identity module owns factor state. The installation policy starts disabled. Password and
federated login lock the account and read this policy under a shared row lock before issuing a
session. An administrator subject to enforcement receives a five-minute restricted cookie.
Only the sign-in methods route accepts it. The route returns enrollment status and a CSRF token
and restricts writes to enrollment, verification or cancellation. No product bootstrap is issued.
The server checks the locked session, account, policy and enrollment again on each transition.
A successful challenge revokes the restricted session and issues a different full-length cookie.
The temporary password gate still applies.

Each account has one random 160-bit authenticator seed. Enrollment requires the current password,
is bound to the initiating session and expires in five minutes. Verification implements
[RFC 6238](https://www.rfc-editor.org/rfc/rfc6238) with six digits, HMAC-SHA1 and a 30-second
step. The server accepts adjacent steps for clock drift and only consumes counters above the
last accepted value. Eight failed attempts within 15 minutes block the account's factor actions
for 15 minutes. Changing enforcement requires a fresh code and password, locks the policy for
update and revokes other administrator sessions. Failed attempts record action and actor only.
New password choices are compared to a small local list of common passwords. The list is
independent of Argon2 verification and rehashing.

The browser renders a local provisioning QR code from the same key used for manual setup.
Confirmation or reauthenticated replacement generates eight 128-bit random recovery codes.
PostgreSQL stores only account-bound SHA-256 digests under a cascading factor foreign key.
During a pending sign-in the transaction deletes one matching digest, records the event and
rotates the session. A rollback restores the code. Policy changes and list replacement still
require an authenticator code. Removing the factor also removes the recovery set.

Provider secrets and factor seeds use AES-256-GCM with random nonces and HKDF-derived keys
bound to their purpose and owner. The migration transaction verifies existing ciphertext and
rewraps values encrypted with a previous key. The previous key is only supplied to the migrator.

### Admission and federation

Registration uses an installation policy row, independent pending requests, and nullable password
hashes. The account_identities table maps unique provider/subject pairs to accounts and enforces
one link per account and provider. A deferred foreign key protects the sole provider of a passwordless
account. Setting a password clears that restriction and enables removal of any identity.
Activation locks the policy and
organization, links the unique normalized Employee email or validates a new card, initializes
account UI and publishes revisions in one transaction. Pending and rejected requests have no
account, session or projection. Bootstrap and explicit administrator creation remain independent.

OIDC uses server-only openid-client discovery with HTTPS endpoints on the issuer origin, bounded
responses, no redirects or caching, and a confidential client using Basic authentication. After
an explicit same-origin start, the browser visits the issuer. A provider-specific callback reads
the authorization code from the fragment, removes it from history and posts it to the same origin.
An independent HttpOnly Strict cookie binds a five-minute state to the browser. The server consumes
that state once, checks the provider revision, S256 PKCE, nonce and signed ID token including
issuer, audience, expiry and verified email. Only the issuer-bound subject resolves a returning user.
Logto uses ES384 and all other presets use RS256. If Authelia needs UserInfo, its subject must
match the signed ID token. A profile link additionally requires the current password, CSRF and
the initiating live session at completion. The server distinguishes linking from login by the
stored flow and never provisions during linking. All registrations start as Employees.
Provider claims cannot change roles or grants.
Projected Employee names and email can all be hidden or absent for a newly provisioned user.
The client and patch parser validate projected rows by UUID. Complete identity checks run after
merging hidden fields and before every persisted write.

A Super Administrator can change roles and direct grants. These changes revoke
older sessions. Each provider edit invalidates its flows and sessions. No directory poll runs.

## Authorization and projection

The database restricts accounts to Employee and Super Administrator. Employee grants are the
five standard read operations. Existing individual grants keep their operation-specific limits.
A system Unit boss assignment supplies the pre-mutation relationship for individual managed
operations. Only Super Administrators bypass checks.

Field and Tag policies resolve the owner, then direct leadership of any system membership, then
other colleagues. Unit and staffing slot rules use boss, membership and remaining colleagues in
that order. Views have one shared Employee row. Named accounts add access. The write audience is
a subset of readers and authorizes ordinary value changes. Structural operations remain separate.
A Unit may narrow its parent and a slot may narrow its Unit. A restrictive unreadable Tag hides
the Employee except for their own card. Built-ins, Tags, system View, Units and slots initially
allow reading. Custom fields and custom Views start closed except for the View creator.
Each non-administrator projection includes edit capabilities for visible resources only.

The projection engine filters the organization before serialization and uses a bounded cache keyed
by organization revision, security revision, account, Employee link, role, grants and the
PostgreSQL document row generation (`xmin`). A restored row can repeat both revision numbers.
Only the server uses the row generation. IDs and values that are unavailable are
absent from objects, arrays, search inputs, counts, Calendar, Data Download, and PNG sources.
Template fields are resolved on the server from the complete document. Each output is authorized
per Employee. Editing a template requires model permission and a writable field policy. Management
IDs in the response are limited to visible system Units. The projection merge preserves unread
field values and Tag assignments. A Tag rule controls assignments on cards where the Tags field is readable.
Without a specific Tag rule the Tags field controls editing. Assigning Tags to slots requires the assignment grant and Tag policies.

Only Super Administrators can load the administration directory and history via
`GET /api/admin?section=audit` or the compatible `GET /api/admin/audit` endpoint. The client resolves stable actor and target IDs against that
directory. The access matrix and server share the audience containment rules. The server also
checks policy references, ancestors and descendants before committing changes. The organization
transaction groups changes by action and records stable IDs under one correlation ID. Explicit
copy and save requests pass through the CSRF-protected commands endpoint before local output.

The Editor tab coordinates selection, View state and presentation through the Editor feature entry.
The display hook derives measured rows, search results and export inputs. The scene query hook
owns the spatial indexes, preview geometry, pinned candidates and hit testing. Row handlers
share the selection anchor with search navigation. Keyboard and clipboard subscriptions own
their fallback timers and discard pending paste requests on unmount. The feature also owns
pointer subscriptions, scene nodes, menus, controls and dialogs. Only release of a gesture
commits its preview to history. The foundational Editor module computes hierarchy curves and
external anchors from supplied geometry. Hover and attachment use the same row surface as PNG.
The image renderer supplies only filtered rows and its own heights and offsets. A missing row
has no attachment point, even on a collapsed Unit.

Editor image export has a separate Super-Administrator-only access-subject boundary. Its subject
list exposes only active account identity summaries, and its CSRF-protected projection endpoint
builds at most one requested View with the selected account's exact role, direct grants, Employee
relationship, Manager relationships, and ACL. The browser derives a self-contained image source
from that projection without installing it in the session store. Preview, Copy, and Save therefore
share one account and revision while the administrator keeps their own session and transient image
settings. Successful alternate projections append a value-free audit event.

Each account UI document also stores image-content preferences as excluded Tag IDs plus the Hide
Staffing Slots flag. The account projection removes missing or unreadable Tag IDs before the client
hydrates them. Both image dialogs reuse the same preferences, intersect exclusions with the
currently selected access subject's Tag catalog, and pass one immutable settings object through
measurement, Preview, Copy, and Save.

The client hydrates a strict local store from this projection. Non-Super-Administrator writes use
`organization.patch`: the server parses a full projected candidate, restores hidden source values,
then applies permission and ACL checks. Super Administrator replacement follows the same parser and
revision transaction.

## Event flow

`GET /api/session` returns account, effective grants, authorized projection, per-account UI, CSRF,
and revisions. `/api/commands` handles typed document commands, `/api/ui` handles UI state, and
`/api/events` sends revision-only SSE notifications. The browser refetches the authorized
projection after organization or security events. A PostgreSQL listener shared by the pool
wakes streams after committed events and session revocation. Notifications carry no data. Each
stream serializes durable reads. A query joins up to 100 session IDs and cursors to active
sessions, returns only global or own-account markers and separates tabs by ordinal.
New streams start at the event head from the same statement. Periodic shared checks keep
idle connections alive and close expired sessions.
Connection, reconnection and peer UI events trigger a no-store read of `/api/ui`. The browser
reuses its projection only if the account ID and both revisions match. A mismatch triggers a
full session read. Restore always uses the full session path. Cancellation releases the subscription.

One state session per mounted store binds MobX reactions to a synchronization coordinator.
React manages the lifetime and presentation. Language changes flush the same queue as other
preferences and revert locally on failure. If the UI debounce expires during a local
organization save, the controller queues one write of the latest preferences until the commands
commit. This allows the server to project a new View selection against the saved document.
A failed command cancels the dependent write. On other tabs, a subsequent UI notification waits
for the document refresh before reading the account settings. The controller checks for concurrent
writes again after the session read. A pending write defers synchronization until it settles.
A superseded read cannot reinstall a previous document. At equal revisions the controller applies
only the authorized UI settings to the existing stores, preserving Editor history. UI write
acknowledgements retain the latest document revision. There is no `BroadcastChannel`, browser
organization persistence, or shared `/api/state`.

## Backup and delivery

Complete transfers require the Super Administrator role. Migration 0009 removes existing
delegations and blocks new ones. The authenticated Backup POST accepts JSON for creation and
`application/vnd.org-tools.restore` for replacement. A four-byte big-endian length precedes at
most 4096 bytes of UTF-8 JSON containing the current password, passphrase and file size, then
exactly that many encrypted file bytes. Credentials never travel in URLs or headers.

Backup includes registration settings, provider definitions, pending requests and identity links.
It excludes client secrets, provider enablement, login flows, sessions, CSRF, setup token and rate
limits. Restore leaves all providers disabled. JSON is validated, gzip compressed, and encrypted with AES-256-GCM using an Argon2id key.
Restore validates a detached graph, takes an exclusive maintenance lock, writes an external
encrypted recovery backup, replaces all portable data in one transaction, and revokes sessions.

Both backup paths keep a forward-only PostgreSQL cursor in the source transaction. History
is ordered by timestamp and ID and validated batch by batch against the same account directory.
Manual creation uses repeatable read. Recovery runs under the exclusive lock. The serializer
traverses the nested document incrementally. Only after validation, byte limits and authenticated
encryption succeed does the server expose the final header and encrypted segments to the download
stream or external recovery file. The version 1 file format is unchanged.

The installation journal retains administrative actions in PostgreSQL independently of snapshots.
A single statement records each portable administrative event and its local copy. Restore and
operator recovery write directly to the journal. Its actor UUID has no account foreign key.
The application can read and append entries. The audit view merges both sources by event ID,
prefers local records, and uses one timestamp and ID cursor across both sources.

The root justfile exposes local development and validation commands. It passes arguments as
quoted positional parameters to the launcher, which owns environment validation, credentials
and cleanup. Static recipes use a toolbox without service dependencies. Browser tests and
gallery capture use an isolated validation runtime. The delivery recipe runs the existing
maintainer CLI on the host to keep GitHub credentials outside Compose.

The launcher fingerprints the Docker recipe, Compose development settings, ignore rules, workspace
manifests, lockfile and package manager configuration. App and migration share a development image.
Migration reads only the current scripts and migrations from the checkout. The ordinary toolbox adds
Git. Its browser target adds Chromium and system libraries for on-demand checks. Installation and
execution agree on CI mode, virtual store settings and the pnpm store path. BuildKit mounts the store
only for installation and the architecture-specific Next cache only for production compilation.

The development and build stages use the same Node 26 image as the production runtime.
Docker uses the built-in BuildKit frontend. Node, PostgreSQL and Alpine come from the Docker
Official Images collection on Amazon ECR Public. The hosted runtime can also fetch the same pinned
Alpine and PostgreSQL indexes from the Google mirror, including the Alpine helper for test cleanup. The
base stage uses npm to install the exact pnpm release declared in `package.json` with lifecycle
scripts disabled. It verifies the version before installing the frozen workspace dependencies.
The runtime starts from a fresh Node image and does not inherit the build stage's pnpm installation.
The build preserves the workspace link to the traced PostgreSQL driver because migrations run
outside the bundled server. The runtime user verifies that import during the image build.

The production image uses Next standalone output, bundled assets, a read-only root filesystem,
dropped Linux capabilities, and UID/GID `10001:10001`. GHCR publishes amd64 and arm64 manifests,
OCI metadata, SBOM, and provenance. Release Please creates conventional SemVer releases. Because
GitHub suppresses workflow events created by the repository token, a successful Release Please
release explicitly dispatches the Container workflow at the returned SemVer tag. The release job
passes `GITHUB_REPOSITORY` to the GitHub CLI so dispatch works without a checkout. The job uses
workflow-scoped `actions: write`. Repository default token permissions remain read-only.

The host-side agent delivery CLI uses the maintainer's GitHub CLI session for integration and
the release merge. It checks the bot identity, signed head and parent, SemVer increment,
changelog and version-only edits without executing release branch code. Only the matching
release PR can receive workflow approval. The merge includes a head SHA precondition.
The CLI verifies the release tag, merge tree, published source archive links, successful
anonymous pull workflow, shared stable tag digest and revision labels for both Linux platforms.
Failure leaves published refs intact for investigation and recovery.

The authenticated Next.js server image is the only production runtime. The repository has no
static-export application or hosted-site deployment; browser validation always exercises the
PostgreSQL-backed server through its same-origin interface.

## Validation architecture

The [module decision](decisions/0001-module-boundaries.md) explains ownership across the
client and server. Run `just modules` to list responsibilities and `just context views` to trace
one capability from the contract through its current implementation and tests.

Current capability checks flag obsolete workflow instructions in maintained specifications and
documentation. Explicit exclusions remain part of the transfer contract. Review changes to
creation and recovery alongside `state-transfer` and `employee-model`. Archived decisions retain
their original context and are outside this check.

The TypeScript import graph enforces a directed production architecture. `packages/types` is the
application-independent contract owner. `i18n` and `lib` may depend on shared types; server and
stores are separate peers above foundational logic; components may use stores and foundational
logic; API routes use server, `lib`, `i18n`, and shared types. Cycles and reverse edges fail Fast.
Knip separately checks dead files and dependency reachability.

Fast is a non-networked parallel static/unit profile. Changed maps merge-base, staged, unstaged, and
untracked paths to owned runtime, Core browser, screenshot, migration, audit, and image evidence.
Unknown product paths select all Core domains; validation-infrastructure changes select Full. The
planner is explanatory rather than an authorization boundary.

Ordinary CI runs Fast and the dependency audit in a toolbox with service dependencies disabled.
Dedicated runtime jobs exercise the development server. Browser and gallery jobs wait for the built
standalone application and migrated database in an isolated Compose project. Core CI selects
build/runtime, browser, screenshot, and image jobs. Nightly, manual, and Release Please Full
Regression partitions all browser scenarios over four independent Compose/PostgreSQL instances,
repeats performance timing, generates the complete gallery twice, proves migration/restart, and
inspects the production image.
The stable aggregate job requires every selected evidence job. Container publication runs native
amd64 and arm64 jobs. Each checks the platform of its untagged digest. After both succeed, the
publisher tags the combined index and attests its digest. CI and Container builds use separate
bounded BuildKit write scopes. See `docs/validation.md` for commands and timing methodology.

The package manager's moderate-or-higher advisory audit runs in CI, Full, and Changed when dependency
inputs change. It does not run in every Fast invocation and never enters the standalone runtime.

The audit wrapper currently recognizes one exact, unpatched, development-only OpenSpec dependency
path for `GHSA-vfj7-8cjw-p6xm`. Its code and tests reject production paths, path drift, a published
patched version, and dates on or after 2026-11-05, forcing an explicit upgrade or review instead of
silently suppressing future findings.

## View commands

The session retains shallow references to replace-on-write rows. The writer compares those
references before materializing a complete document. A single Unit replacement, canvas update,
canvas deletion or View settings edit uses `organization.view` with stable IDs and positions.
The server overlays the authorized baseline, parses the result and runs ordinary access checks.
SQL paths come from the difference between validated storage documents. A changed projection
or access set falls back to a fresh authorized response. Multi-record and structural changes
retain the existing revision and conflict handling.

## Employee integrations

The integrations module owns its authenticated Administration endpoint, client panel
and PostgreSQL source profiles. Save and removal recheck the active administrator and
source revision within the transaction that writes the audit event. Each source retains
up to 50 activity entries. The credential rotation job handles sealed service passwords.
Profiles start paused and never initiate reads merely by opening Administration.

The OData reader opens sealed credentials only for approved service roots. It reads
metadata and projected collection pages with bounded time, bytes and counts. It checks
counts at both ends and rebuilds page paths under the fixed service root. No remote
request holds the organization lock. Session and profile checks guard diagnostic writes.

The server adapter matches a finite wire dictionary against metadata. It projects
identity, scalar directory fields and effective assignment facts. Employment references
are separate from person references. Multiple active jobs suppress ambiguous job fields.
A dismissal is effective after the final working day, using UTC calendar boundaries.
Unknown events, duplicate timestamps per job, missing employees and incomplete
history abort the snapshot. Optional structure and history capabilities remain distinct.

A Next.js Node startup hook checks due sources every 15 seconds. Workers claim one
source with SKIP LOCKED, a fresh revision and a four-minute lease. A stale result
cannot commit after a competing claim, edit, pause or Restore. Failures retry at the
configured interval. Installation-local links reserve each Employee for one source,
including missing targets. Scheduling, audit, the organization document and identity
indexes commit atomically after a fresh read. Preview digests cover the snapshot, rules,
source version, bindings and both local revisions.

Accepted active job references and a fingerprint of the assignment set are stored
with each employee link. A missing previously accepted reference blocks transitions.
Only changed checkpoints are written. Scheduled policy holds are reevaluated against
current data at manual review. Suspension increments the security revision and
revokes sessions atomically with the lifecycle audit and checkpoint.

Each enabled source owns a set of external department references mapped to local
system View UUIDs. A digest covers the name, parent, manager, ordered membership
and positions. Local drift pauses structural updates pending a manual review.
The projection validates the tree and canvas references before writing. Explicit
leaders are members. New teams use the Editor layout routine. Any accepted team
change advances both organization and security revisions.
