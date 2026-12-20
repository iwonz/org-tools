# single-state-runtime Specification

## Purpose
Define the strict authenticated server state contract, PostgreSQL persistence, and authorized client projection.
## Requirements
### Requirement: One authenticated server owns current organization data
Org Tools SHALL have exactly one self-hosted application runtime backed by PostgreSQL. Organization
data SHALL be mutated only through authenticated commands, durable UI SHALL be account-specific,
and clients SHALL receive only authorized projections. Browser snapshots, alternate static
runtimes, SQLite persistence, `BroadcastChannel`, and whole-state APIs MUST NOT exist.

#### Scenario: Open an authenticated tab
- **WHEN** an account with a valid session opens the application
- **THEN** the server returns its current authorized projection and per-account UI state without exposing a complete State

#### Scenario: Open without a session
- **WHEN** a caller without a valid session opens an initialized installation
- **THEN** only localized Login and nonsecret bootstrap status are available

### Requirement: Per-account UI state remains bounded and separate
The server SHALL persist locale, theme, shell, active workflow, searches, filters, Download settings,
active View, viewport, selection, and distribution mode per account with the same bounded shapes as before.
Transient overlays, drafts, clipboard, generated output, invalid input, history, and export sessions
MUST NOT persist. Malformed or inexact UI payloads MUST return the standard invalid-input response
without writing data.

#### Scenario: Two accounts use different UI state
- **WHEN** two accounts change locale, active View, filters, or viewport independently
- **THEN** each account restores only its own bounded UI state while organization data remains shared

#### Scenario: Reject malformed UI state
- **WHEN** an authenticated account submits a UI object outside the exact production schema
- **THEN** the server returns an invalid-input response and preserves the prior per-account UI state

### Requirement: UI synchronization preserves local edits

The browser MUST keep per-account UI updates separate from the authorized organization document.
It SHALL reject stale reads and preserve newer organization and security revisions during UI writes.

#### Scenario: Finish an arrow while a UI refresh is in flight
- **WHEN** an earlier account UI read returns during or after local arrow creation
- **THEN** the new arrow remains visible and undoable and a successful command remains durable

#### Scenario: Apply current peer preferences
- **WHEN** a valid UI notification arrives at an idle tab with an unchanged organization revision
- **THEN** the tab applies the preferences without replacing the document or its history

#### Scenario: Discard a cancelled or superseded read
- **WHEN** the controller is inactive or a local change has superseded a pending UI response
- **THEN** the stale response cannot replace the active document or the newer local selection

### Requirement: Dependent account settings follow document saves
The browser SHALL wait for an outstanding local organization save before submitting dependent account settings. It MUST use the latest selection, preserve account isolation and leave server-side filtering intact.

#### Scenario: Create a View while saving is slow
- **WHEN** the user creates a custom View and the account UI debounce expires while the command is pending
- **THEN** no account write submits the new View before the command succeeds
- **AND** after the save, a reload and another idle tab of the same account show the selected View

#### Scenario: Receive a document event and a selection together
- **WHEN** a UI notification for the same account follows a document notification while its refresh is still in flight
- **THEN** the idle tab applies the current authorized selection without losing it to a superseded read

#### Scenario: Reject an organization command
- **WHEN** the document save fails with an unsaved View selection queued
- **THEN** the client reports the failure and does not flush the dependent write as if the View had been saved

### Requirement: Shared command and navigation contracts
The browser and server SHALL use shared types for Administration, registration management, organization edits and output authorization. The server SHALL validate unknown request bodies before applying commands. The shell and account UI projection SHALL derive eligible tabs in the same order from current effective access.

#### Scenario: Commit an organization edit
- **WHEN** an edit includes both revisions and an optional canonical business hash
- **THEN** the server validates its envelope and on success returns the authorized projection, updated access and both revisions

#### Scenario: Reject an invalid envelope
- **WHEN** a command is unknown, extends a closed shape or carries an invalid revision or hash
- **THEN** decoding rejects it before any product mutation

#### Scenario: Authorize an output
- **WHEN** an authenticated client requests Download or Image export
- **THEN** it submits only the operation discriminator with the CSRF header and requires a successful authorization response

#### Scenario: Lose navigation access
- **WHEN** a tab is no longer available in effective access
- **THEN** the server and shell use the same first available fallback when one exists

### Requirement: Independent organization validation
The server SHALL validate an organization graph without constructing editor or Download preferences. Combined state parsing SHALL validate the same graph and then the supplied account UI references. Browser output actions SHALL be separate from parsing.

#### Scenario: Validate a document
- **WHEN** a server command or Backup supplies only a document
- **THEN** all graph invariants including live filter references are checked without UI state

#### Scenario: Validate combined state
- **WHEN** valid data is paired with preferences referencing another View
- **THEN** combined parsing rejects the invalid references without changing either input

#### Scenario: Handle a projection
- **WHEN** a projected document omits distinguishing Employee data
- **THEN** only projection-specific exceptions apply and complete-document validation remains strict

### Requirement: Account synchronization has one owner
One coordinator SHALL own organization and account UI writes per mounted store, suppress echoes, discard stale reads and reconcile after event stream connection. All preference writes including language changes SHALL use this path.

#### Scenario: Change language during a save
- **WHEN** the user selects a language while a document save is pending
- **THEN** one preference write containing the language follows successful document persistence and failure is surfaced without confirming the selection

#### Scenario: Supersede a controller
- **WHEN** an old controller finishes asynchronous work after disposal
- **THEN** it cannot replace the active account, projection, UI or write status

#### Scenario: Receive a delayed UI event
- **WHEN** the event refers to a local write whose response arrives later
- **THEN** the coordinator consumes the echo and preserves distinct peer changes

### Requirement: Targeted edits preserve the authorized baseline
Existing Employee, Tag, field and View replacements MAY travel as one record. The server SHALL validate its identity against the authorized baseline and apply the existing document and permission checks. Compact results SHALL reconstruct the current authorized projection on the exact initiating baseline. If visibility changes, the response MUST carry the new authorized projection.

#### Scenario: Edit one record
- **WHEN** exactly one existing record changes without collection or order changes
- **THEN** the browser can send only the changed record and both revisions
- **AND** the response omits unrelated rows when their projected values remain identical

#### Scenario: Move one Unit
- **WHEN** a Super Administrator changes only one Unit position and update timestamps
- **THEN** the server can update the matching Unit without materializing the organization or reading avatars
- **AND** audit and notification commit with the new revision

#### Scenario: Reject a stale targeted edit
- **WHEN** either revision differs or the record is outside the authorized baseline
- **THEN** the command cannot overwrite newer or hidden state

### Requirement: Deterministic indexed membership and sorting
Organization model construction SHALL reuse English numeric base collation and index positions once per manual Unit while retaining membership order and the first matching position.

#### Scenario: Large manual team
- **WHEN** members and positions are listed in different orders
- **THEN** each employee keeps the first matching position and the existing boss flag

### Requirement: Typed element and Unit commands
A single canvas update or deletion, Unit replacement or settings change SHALL send a typed patch on the exact authorized View and both revisions. Acknowledgements SHALL use authorized data and fall back to the full projection on other changes. The server SHALL retain graph validation and authorization.

#### Scenario: Change one element
- **WHEN** one existing text, sticker or arrow is edited
- **THEN** the request size depends on that element and the editor does not serialize unrelated records

#### Scenario: Reject stale edits
- **WHEN** the View, object or revision no longer matches
- **THEN** the server rejects the update without mutating the document

### Requirement: Lightweight preference reconciliation
The browser SHALL reconcile peer preferences with an account identifier and both revisions and fetch the full session on mismatch. Server preference reads and writes SHALL filter references against current access. Reuse SHALL be bounded by entries and estimated bytes, scoped to account, grants, role, document row and both revisions. Cached results SHALL be detached and immutable.

#### Scenario: Apply a peer update
- **WHEN** the account and both revisions match
- **THEN** only the authorized preferences and version metadata are transferred

#### Scenario: Reconcile a changed session
- **WHEN** either revision or the account differs
- **THEN** the browser checks the full session before applying the update

#### Scenario: Refresh after restore
- **WHEN** a restored row repeats previously cached revisions
- **THEN** the old projection cannot be reused for that row
