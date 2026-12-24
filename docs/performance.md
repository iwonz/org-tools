# Performance

The maintained target is 20,000 Employees and 4,000 Units.

## Startup and compilation

Turbopack compiles development routes on demand. Measure container startup, readiness, the first
response and interactive browser readiness separately. Repeat with the same disposable volumes.
Use a separate clean project to measure cold startup without removing another project's caches.
The authenticated shell loads each tab through a dynamic import. Locale fonts remain in the root
layout. Editor-only font declarations travel with the editor chunk. PNG rendering still waits
for the requested fonts. All font files are served from the application.

The UI targets Chrome and Edge 111+, Firefox 113+ and Safari 16.4+ to preserve the established
OKLCH tokens. Browser tests sample both compiled palettes in sRGB, check text contrast and
compare a manager badge with the exported PNG. They also verify that editor font declarations
are absent on the sign-in screen and available in the editor.

## Validation

All unit tests remain mandatory because their complete runtime is only a few seconds. Expensive
browser feedback follows affected modules in local Changed and ordinary CI. Nightly, manual and
release Full Regression partition the complete browser catalog across four isolated one-worker runtimes and
runs static/runtime, gallery, and production-image evidence concurrently. The gallery remains two
complete deterministic passes. Each repository runner prints command and total wall time so the
critical path and regressions can be compared without recording application data.

## Server

Organization mutations lock and parse one JSONB document once, update the Employee identity index
in the same transaction, and use optimistic revisions to avoid lost updates. Security mutations use
a separate revision. SSE sends revision markers instead of documents.

While streams are active, one PostgreSQL connection per pool listens for committed changes.
A wakeup groups simultaneous subscriptions by pool in a microtask. One SQL query validates
up to 100 sessions and returns up to 100 ordered markers for each subscription. A shared wake
at 10, 50 or 100 idle subscriptions therefore costs one round trip. Concurrent
wakeups during a read coalesce. A shared 15-second fallback reconciles missed notifications
and checks expiry even on an idle installation. The last subscriber releases the listener.
Opening or reconnecting an event stream reconciles preferences and checks both revisions.
Unrelated UI notifications produce no extra heartbeat bytes.

The identity pass compares normalized emails by UUID in linear time. On a roster of 20,000
unchanged Employees it issues zero synchronization statements. An additions-only batch uses
one insert. A mixed update uses at most three statements to check affected links, free changed
emails and insert current pairs. These counts cover only identity maintenance. Organization
validation and the document write still process the full graph. UI event insertion reads
revisions directly in PostgreSQL after the authorized UI projection.

Authorized projections build normalized membership and hierarchy indexes once per cache entry. A
process-local LRU retains at most 64 detached, frozen results and an estimated 64 MiB of
projection data. This estimate excludes engine overhead and auxiliary indexes. Oversized
results bypass retention. A hit needs only a version lookup to reuse the projection and its
visible identifier sets. One Employee set serves every View. Cold filtering remains
linear in visible Employees, Units, assignments, Tags, fields, slots, Views, and Canvas elements.
Alternate image-export projections reuse this cache, return one View, and use a separate bounded
browser cache keyed by account, View, optional root Unit, and both revisions. In-flight work is
cancelled when the selected account or either revision changes.

OIDC uses indexed provider/subject, account/provider and email lookups. The profile requests
its provider list on demand. An Authelia exchange can make one additional UserInfo request. External exchanges run outside database
transactions, with an eight-second timeout and 512 KiB response limit per request. Only creation of
a missing Employee requires parsing the organization. Administration presents the oldest 200 pending
requests, advancing as each is resolved.

An enforced administrator sign-in adds a short challenge and a local HMAC check. Policy changes
serialize against issuance. Credential rotation scans only configured provider secrets and
registered authenticator keys during migration. Ordinary product requests never decrypt seeds.
A recovery sign-in deletes one indexed digest. Regeneration writes eight digests in one batch.

PostgreSQL indexes normalized account/Employee email, session digests and expiry, audit time/actor/
action, and server-event order. Login rate buckets are updated atomically. Migrations use one
advisory lock and never race application startup.

Projection builds direct-report and team membership indexes before per-resource checks.
Organization writes group changed entities into one audit row per action with bounded ID lists.
Audit loads on demand. Each query returns at most 25 events and checks one additional row for
pagination. The last event ID resolves to a timestamp and ID cursor in PostgreSQL. Date filters
use a UTC interval. Free-text matching can scan history, so the client debounces typing, cancels
superseded requests and supports narrowing searches by action, actor and date.

A save may send `retainedAvatarIds` and null placeholders for unchanged visible photos.
The response can use the same representation. The server still validates the complete graph.
In the deterministic test 1,024 photo fields with 16 KiB each take less than 128 KiB combined
on the wire including IDs. Unchanged photos cause zero writes to the avatar table. Data URLs
can occupy up to 64 MiB in aggregate on ordinary writes. A larger restored set can shrink or
stay unchanged. Initial reads, revision refreshes, backups and business hashes still process
the full authorized or server-side document. Canvas images remain in JSONB.

A targeted edit sends one existing record. The synthetic 20,000-Employee test bounds a name
change with an unchanged photo to less than 2 KiB. A single Super Administrator Unit move
takes less than 512 bytes in the fixture and avoids reading the document or photos into Node.
PostgreSQL can still rewrite the JSONB value internally. The browser still serializes its
local state for change detection. Other record edits retain full server validation, and
reorders, multi-record changes and display settings use document commands.

## Browser

The employee JSON preview limits input to 10 MiB, 20,000 objects and 100 distinct keys.
It indexes existing matches once per review and tracks accepted rows in source order.
For explicit matching, each card produces at most eight group keys with up to eight
fields per key. Shared fields are normalized once per card for all groups. An ambiguous
index entry prevents updates without scanning the directory for every input row.
Selection changes reuse the review. Each page renders at most 25 rows, while selection and
totals span the whole batch.

Employee and Unit catalogs retain derived maps, virtualized rows, bounded search values, and
measured variable heights. The Editor keeps spatial indexes and renders only visible geometry.
Authorized projection hydration occurs once per revision; UI-only writes do not rebuild the
organization.

Employee card DOM and Canvas share measured rich-line layout, Tag/position chips, wrapping, line
gaps, bounds, hit testing, and anchors. Text measurement and parsed templates use bounded caches
that include font, locale, direction, width, density, and content.

## Output and Backup

Data Download streams one authorized traversal and performs optional line de-duplication with a
bounded set. Image preview and final output use the same filtered document and enforce pixel and
dimension limits.

Image Tag exclusions use one bounded ID set per render and are applied before rich-line, Slot, and
Unit-footer measurement. Hiding Staffing Slots filters rows and dependent attachment chains before
bounds are calculated. The Tag selector virtualizes its visible catalog, while Select all and
Deselect all remain one linear pass over the complete authorized catalog.

Manual and pre-replacement Backup fetch up to 256 portable audit records per cursor read.
Each batch is checked against the account directory and counted toward the one-million-row
limit. The serializer visits nested organization arrays and writes at most 48 KiB of UTF-8 per
chunk. It still encodes individual scalar values and table rows in memory. The manual
repeatable-read transaction now stays open through compression and encryption.

Both paths retain the organization, other validated tables and completed encrypted segments.
The download and recovery writer reuse the segments. Restore still receives a binary file
and holds the decoded candidate in memory. It validates the graph before acquiring the exclusive
maintenance lock, then creates the recovery copy and inserts up to 256 rows per statement.
The test with a 4 MiB photo collection checks the serializer chunk bound and the exact UTF-8
byte limit. This bound applies to each write and does not cap total process memory.

Performance browser coverage loads 20,000 Employees, 4,000 Units, and bounded Canvas content through
the authenticated PostgreSQL runtime. Cold setup waits for the saved Editor tab and its deferred
canvas with the same 30-second readiness allowance used for other cold navigations. This setup
precedes interaction sampling. A separate cleanup window restores the baseline even on a failed
initial load. Deterministic limits on scans, renders, writes, layout work,
spatial candidates, and serialization remain blocking whenever the Editor domain is selected.
Shared-runner frame timing is excluded from ordinary gates. Full Regression warms the workload,
records three pan and input windows, publishes their metrics, and fails only above a median pan p95
of 100 ms, median input p95 of 200 ms, or any single latency of 1000 ms.

Static architecture and dead-source analysis run in every Fast validation. Registry advisory checks
run in CI, Full, and dependency-affected validation. Security response headers are constant
configuration, and the UUID consolidation removes duplicate fallback logic without adding work to
rendering, projection, persistence, or interaction paths.

## Editor commit evidence

The large synthetic workload measures Escape to request, Escape to complete response, request
bytes, model builds and history captures. The first local structural run took 8,932 ms to send
and 11,074 ms to finish with 4,264,732 bytes, one build and two captures. These elapsed times
include automation and host scheduling. Compare the same mode and workload. The browser checks
the exact write count and deterministic bounds even on shared runners. No document data is logged.

## Directory construction

The model reuses numeric English collation for labels, names and field options. Position
labels keep their original base-sensitive ordering. Each manual Unit indexes positions once
and preserves its first assignment, including an explicit null. The wide-team test counts
position reads independently of processor speed.

## View invalidation

Persistence observes each View revision. The directory cache follows Unit membership and
configuration, View settings, Employees, Tags and field definitions. Canvas content and position
changes preserve the directory and membership indexes. Views without live filters share manual
and final search documents. The large text commit must cause zero model builds.

## Command sizes

A short single-element edit uses less than 5 KiB in the synthetic unit test. The 60,000-character
browser scenario allows 70 KiB including metadata. The ordinary targeted path reuses references
for unchanged arrays. Server-side document validation and PostgreSQL JSONB rewriting still
depend on total organization size.

## Undo retention

An ordinary edit captures replace-on-write array references until commit. History keeps
defensive copies of the original and replacement rows only. Changes to membership of the
arrays, row order, layout or settings and explicitly merged commands retain full snapshots.
The stack holds up to 100 entries. The large browser text commit must retain zero full snapshots.

A synchronization pass projects at most 20,000 people, 20,000 assignments and
40,000 events. Matching uses directory indexes. The UI initially renders 40 review
rows. The server rejects previews over 16 MiB.

The team projection accepts up to 4,000 departments per source and bounds the
parent chain at 128 edges. It skips layout on runs without new departments. Review
renders the first 30 changed teams and expands on demand.
