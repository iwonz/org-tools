# project-tooling Specification

## Purpose
Define the specification workflow, privacy-preserving development commands, and public automation.
## Requirements
### Requirement: Browser performance separates structural and timing evidence
Affected Editor validation SHALL block on deterministic large-model serialization, scan, write,
index, layout, and render budgets without using browser elapsed time. Full Regression SHALL warm the
20,000-Employee / 4,000-Unit workload, collect three timing windows, publish their values without
organization data, and reject only sustained or gross latency regression. Automatic retry MUST NOT
turn a failed timing assertion into passing evidence.

#### Scenario: Validate an affected Editor change
- **WHEN** Changed or Core validation exercises the large Editor workload
- **THEN** full scans, serialization, excess renders, and unexpected writes fail while frame timing is recorded without a blocking threshold

#### Scenario: Measure Full Regression timing
- **WHEN** nightly, manual, or release Full Regression runs
- **THEN** it fails when median pan p95 exceeds 100 ms, median input p95 exceeds 200 ms, or any measured latency exceeds 1000 ms

#### Scenario: Observe one noisy ordinary frame
- **WHEN** an ordinary Core runner produces a slow frame while every structural budget holds
- **THEN** the run does not retry or fail solely because of that elapsed sample

### Requirement: Production dependencies follow explicit architecture boundaries
Repository validation SHALL parse the production TypeScript import graph, reject dependency cycles,
and enforce documented direction between shared contracts, foundational logic, server modules,
client stores, components, and application routes. Existing code MUST satisfy the graph without
path-specific exceptions, and the check MUST run in Fast and Core validation.

#### Scenario: Reject a reverse layer dependency
- **WHEN** foundational logic imports a client store or a component imports a server module
- **THEN** architecture validation fails with the source, target, and violated boundary

#### Scenario: Reject a production cycle
- **WHEN** production modules form a direct or transitive import cycle
- **THEN** architecture validation fails with the complete cycle path

#### Scenario: Share a cross-layer contract
- **WHEN** server, store, rendering, and export code require the same public type
- **THEN** the type is owned by shared contracts or foundational logic rather than a later runtime layer

### Requirement: OpenSpec governs repository changes
The repository SHALL include the Codex OpenSpec integration, English project context, strict
validation, and archived capability specifications.

#### Scenario: Specification validation
- **WHEN** `pnpm spec:validate` runs
- **THEN** all active changes and main specs pass strict non-interactive validation

#### Scenario: Telemetry-free specification commands
- **WHEN** a contributor runs OpenSpec through `pnpm spec -- ...`
- **THEN** the repository wrapper applies the CLI's documented telemetry opt-out variables

### Requirement: Repository changes complete one closed delivery lifecycle
Agents MUST carry each authorized repository change from a clean default branch through validation,
integration, SemVer release and verified publication. The repository SHALL provide executable
delivery automation. Explicit user limits and external blockers MUST be honored and reported.

#### Scenario: Clean current start
- **WHEN** an agent starts work
- **THEN** it fetches origin, fast-forwards clean main, checks equality with origin/main and resolves
  any active change before creating an isolated `change/<name>` branch

#### Scenario: Isolated OpenSpec implementation
- **WHEN** architecture, specifications, business logic or any other behavior may change
- **THEN** the agent creates or continues one matching OpenSpec change, reads proposal, design,
  delta specifications, tasks and relevant documentation before implementation and updates code,
  tests, documentation, locales, screenshots and task status together as applicable

#### Scenario: Editorial exception
- **WHEN** only editorial Markdown in the documented allowlist changes without altering a contract
- **THEN** the agent MAY omit OpenSpec and MUST still perform all other delivery steps
- **AND** ambiguous or expanded scope requires the full OpenSpec cycle

#### Scenario: Validated and archived change
- **WHEN** implementation is complete
- **THEN** the agent tests the implementation, synchronizes and archives applicable deltas, strictly
  validates the specifications and verifies there is no active change before integration
- **AND** Changed on the reviewed tree and any required local Full validation pass before publication

#### Scenario: Verify delayed UI synchronization
- **WHEN** release validation draws an arrow while a session refresh is pending
- **THEN** it waits for the successful save of that arrow's selection before sending a later peer
  preference and still verifies undo, redo and reload

#### Scenario: Integrated delivery
- **WHEN** the reviewed change is ready and publication is authorized
- **THEN** the agent integrates the validated revision into fresh main without rewriting history,
  pushes, verifies CI, Release and Container and waits for the generated SemVer release PR
- **AND** only the expected same-repository bot PR with verified version and changelog changes
  and passing CI and Full Regression on the current head may be merged with a head precondition
- **AND** the agent verifies the merge workflows, GitHub Release, tagged sources and public GHCR
  package, removes its merged branch and confirms clean matching refs

#### Scenario: Interrupted or blocked delivery
- **WHEN** the user limits publication, checks fail, evidence is stale or a service blocks delivery
- **THEN** the agent preserves unknown and unmerged work, identifies the exact incomplete step,
  resumes only with verified evidence and never reports partial publication as complete

### Requirement: Browser validation fails on unexpected runtime diagnostics
Development and production browser validation SHALL monitor every owned page for console errors and
warnings, uncaught page errors, hydration diagnostics, failed application requests, and failing
same-origin resource responses. React, Next.js, MobX, localization, accessibility, and application
diagnostics MUST NOT be suppressed or allowlisted. Any exception for browser-generated noise MUST
be narrow, documented beside its matcher, and include no organization data.

#### Scenario: Development React diagnostic
- **WHEN** the development probe renders and interacts with the application while React development
  diagnostics are enabled
- **THEN** a render-phase update, hydration mismatch, uncaught error, or unexpected console warning
  fails the probe with its source and message

#### Scenario: Complete production workflow audit
- **WHEN** the maintained authenticated-server browser catalog exercises Setup, Login, Backup,
  Restore, theme, language, Teams, Employees, Editor, Calendar, Data Download, menus, dialogs, and
  representative authorized mutations
- **THEN** every page finishes without an unexpected console error or warning, page error, failed
  application request, or failing same-origin resource response

#### Scenario: Actionable failure report
- **WHEN** an unexpected browser diagnostic occurs
- **THEN** validation reports the runtime, scenario, diagnostic category, URL when available, and
  message without transmitting the diagnostic or synthetic state outside the local test process

### Requirement: Public automation uses supported action runtimes
Repository CI, Release, and Container workflows SHALL use maintained official action major versions
whose declared inputs are supported and whose JavaScript runtimes are accepted by GitHub-hosted
runners without deprecation annotations.

#### Scenario: CI workflow starts
- **WHEN** GitHub runs the repository validation workflow on a clean checkout
- **THEN** checkout, Buildx, screenshot artifact upload, and other workflow actions execute on their
  maintained runtimes without deprecated-runtime annotations

#### Scenario: Release and container workflows start
- **WHEN** GitHub runs Release Please or publishes a main or SemVer container image
- **THEN** release, metadata, build, registry, SBOM, and provenance actions use supported majors and
  accepted inputs without deprecated-runtime or unexpected-input annotations

### Requirement: Documentation and gallery cover current product surfaces
The repository SHALL consistently document the authenticated PostgreSQL server, account access,
Backup/Restore, authorized Data Download and image export, six bundled locales, Arabic RTL,
Employees, JSON employee import, Units, global Tags, isolated Editor Views, staffing slots, Calendar, and container
operations without presenting removed browser-only, SQLite, State Import/Export,
Analytics or Open Position behavior as current. GitHub Pages SHALL describe the product and link to installation. Historical OpenSpec archives and
Git history MAY retain completed records. The maintained gallery SHALL contain exactly 56 synthetic
PNG files and README SHALL feature the nine current product surfaces, an illustrated overview and a Docker quick start.

#### Scenario: Validate current documentation
- **WHEN** repository validation scans current capability specs, documentation, contribution templates, and automation
- **THEN** current behavior and terminology agree with implemented routes, persistence, delivery, and maintained tests

#### Scenario: Run the site checks alongside static analysis
- **WHEN** Fast runs the complete unit suite alongside the other static checks with more than four CPUs available
- **THEN** Vitest uses at most four workers and preserves all tests and their existing time limits

#### Scenario: Generate the current gallery
- **WHEN** screenshot generation runs twice against the authenticated production server
- **THEN** exactly 56 declared synthetic PNG files are replaced and both SHA-256 manifests match

#### Scenario: Inspect README previews
- **WHEN** a visitor opens README
- **THEN** nine current product previews are featured and every linked PNG exists

### Requirement: Localization validation covers every supported catalog
Automated checks SHALL validate exact keys, placeholders, non-empty translations, allowed technical
tokens, browser detection, writing direction, and representative visible and accessibility surfaces
for `en`, `zh`, `ru`, `es`, `fr`, and `ar` in the authenticated production server.

#### Scenario: Validate six catalogs
- **WHEN** repository and browser validation runs
- **THEN** every supported locale passes static parity and runtime surface checks without fallback copy

#### Scenario: Validate large localized data
- **WHEN** Editor exercises 20,000 Employees and 4,000 Units
- **THEN** locale-only UI changes do not serialize organization state or trigger per-frame full scans

### Requirement: Gallery documents Employee schema, Tags, and Calendar
The deterministic gallery SHALL contain 56 PNG files: the maintained workflows plus View selection,
copy creation, isolated editing, rename/delete, and Unit note Preview/Editor scenarios. Every PNG SHALL use synthetic data and
appear identically across two generations.

#### Scenario: Regenerate the gallery
- **WHEN** screenshots are generated twice from the same clean production build
- **THEN** all 56 referenced PNG files exist and their SHA-256 manifests match

### Requirement: Large-model validation remains bounded
Automated checks SHALL exercise 20,000 Employees and 4,000 Units with identity, Tag, custom field,
filter, and output indexes, and SHALL fail on organization serialization or complete-list
rendering caused only by UI interaction.

#### Scenario: Filter the large fixture
- **WHEN** a custom filter changes on the maintained fixture
- **THEN** indexed matching and virtualized options respond without rebuilding organization state

### Requirement: Gallery verifies Tag fill semantics
The deterministic screenshot gallery SHALL show named, arbitrary, and alpha Tag colors as readable
filled surfaces without separate leading color dots in representative Employee, Tag catalog,
Calendar, assignment, and Editor PNG workflows. Tag supporting frames SHALL show the separate rename
modal, row-level quick color Popover with full palette, opacity controls, exact type Select, wrapping
preset chips, and Apply or Cancel actions, plus the full Employee membership dialog. The maintained
Template token frame SHALL show the Format help affordance and localized guidance.

#### Scenario: Regenerate Tag-bearing frames
- **WHEN** the maintained 56-frame gallery is generated twice from unchanged source
- **THEN** affected PNGs show named, arbitrary, and transparent fills, compact presets, opacity, draft actions, flat rows, rename, membership, and identical hash manifests

#### Scenario: Validate exact custom color behavior
- **WHEN** browser validation enters HTML Keyword, HEX, RGB, and RGBA colors plus opacity in the authenticated server runtime
- **THEN** valid drafts preview locally and Apply resolves one canonical color, invalid or canceled drafts preserve the previous value, and the type Select remains inside its parent Popover

#### Scenario: Validate shared picker consumers
- **WHEN** browser validation opens Tag, distribution, Text, Sticker, and Arrow color controls
- **THEN** every shared Popover exposes the same compact presets, opacity, atomic Apply, and Cancel behavior while the Image-export background uses the same picker contract

#### Scenario: Validate Format guidance
- **WHEN** browser validation visits each token-aware Format surface
- **THEN** a help icon follows the label and exposes localized `@` guidance on hover and keyboard focus

### Requirement: Gallery verifies universal Unit Tag footers
The maintained Editor screenshots SHALL show content-sized direct-Tag footer chips with the
universal 8 pixel inline inset, 6 pixel two-axis gaps, and no extra trailing area after the measured
count. Screenshot generation SHALL retain the maintained 56 declared scenarios.

#### Scenario: Regenerate Editor frames
- **WHEN** the deterministic gallery is generated twice from unchanged source
- **THEN** affected Editor frames show universally sized evenly inset footer chips and all 56 PNG hashes match between runs

### Requirement: Large multi-View validation remains bounded
Automated checks SHALL exercise global Employee mutation, active View switching, Data Download source
switching, and Tag footer derivation with 20,000 Employees and 4,000 Units without eager inactive-View
rebuilds, UI-triggered organization serialization, or complete-list rendering.

#### Scenario: Switch a large View
- **WHEN** the maintained large fixture changes active View, viewport, or selection
- **THEN** only required derived structures build and no organization write occurs until a structural command

### Requirement: Gallery and browser checks cover refined cross-View interactions
The maintained 56-frame deterministic gallery SHALL cover the current scenario set while updating the
Editor View, clipboard, and Unit footer frames. Browser validation SHALL exercise cross-View paste,
all four edge-pan drag modes, nested and multi-selection deletion, and tooltip absence in the
authenticated server runtime without console, page, resource, or external-network diagnostics.

#### Scenario: Regenerate affected Editor frames
- **WHEN** the 56-frame gallery is generated twice from unchanged source and fixtures
- **THEN** complete wrapping footer Tags and the current View interactions appear with identical SHA-256 manifests

#### Scenario: Validate large interaction performance
- **WHEN** edge-pan and deletion are exercised with 20,000 Employees and 4,000 Units
- **THEN** no drag frame serializes organization state or performs a complete Unit scan and release creates at most one viewport commit and one structural command

### Requirement: Validation and gallery cover Unit Markdown notes
Repository validation SHALL cover strict Unit note state, View-local history and copying, safe
Markdown, server persistence, localization, accessibility, and browser diagnostics. The
deterministic gallery SHALL contain exactly 56 PNGs including Unit note Preview and Editor scenarios
while the README retains its nine featured frames.

#### Scenario: Generate Unit note frames
- **WHEN** screenshot generation runs twice from unchanged source and fixtures
- **THEN** all 56 PNGs have identical hashes and the two note frames show Preview and Editor with
  synthetic Markdown content

### Requirement: Validation and gallery cover Editor distribution mode
Repository validation SHALL cover strict View UI state, manual and Live membership, bounded
derivation, context-switch accessibility, persisted highlighting, single-selection connections,
multi-selection suppression, collapsed fallbacks, output exclusion, localization, and browser
diagnostics. The deterministic gallery SHALL contain exactly 56 PNGs while README retains nine
featured frames.

#### Scenario: Generate distribution frames
- **WHEN** screenshot generation runs twice from unchanged source and fixtures
- **THEN** all 56 hashes match and supporting frames show status highlighting plus selected placement connections

#### Scenario: Validate the large Editor
- **WHEN** 20,000 Employees and 4,000 Units exercise distribution mode
- **THEN** selection and viewport changes do not rebuild membership indexes, scan all Units, or write organization state

#### Scenario: Validate a large noted Editor
- **WHEN** performance coverage renders 20,000 Employees and 4,000 Units with closed notes
- **THEN** no note Markdown is parsed, no organization write occurs, and spatial canvas behavior
  remains bounded

### Requirement: Validation covers Tag-filter bulk selection
Repository validation SHALL cover complete Tag selection, complete deselection, disabled states,
Without tags independence, shared filter consumers, six locales, RTL, large virtualized catalogs,
the authenticated server runtime, and browser diagnostics. The maintained deterministic gallery SHALL remain exactly 56
PNGs and update its existing Employee-filter frame without adding a scenario.

#### Scenario: Validate shared filter consumers
- **WHEN** browser coverage exercises Tag filters in ordinary and Live Unit workflows
- **THEN** the same bulk controls and one-update semantics work without console, page, resource, or network diagnostics

#### Scenario: Regenerate the gallery
- **WHEN** screenshot generation runs twice from unchanged source and fixtures
- **THEN** all 56 hashes match and the existing Employee-filter frame shows the bulk Tag actions

### Requirement: Validation covers bulk distribution and Tag discovery
Repository validation SHALL cover single, all, and mixed distribution selections, one bounded UI
update, multi-placement row actions, read-only map navigation, searchable locale-aware Tag options,
search-scoped bulk selection, inline catalog counts, the authenticated server runtime, six locales, RTL, browser
diagnostics, and maintained large-model limits. The deterministic gallery SHALL contain exactly 56
PNGs while README retains nine featured frames.

#### Scenario: Validate the production runtime
- **WHEN** browser coverage exercises the workflows in the authenticated server application
- **THEN** behavior matches without console, page, resource, or unexpected network diagnostics

#### Scenario: Validate the large model
- **WHEN** 20,000 Employees and 4,000 Units exercise the placement map and Tag filters
- **THEN** viewport and selection do not rebuild membership indexes, the map reads only one Employee's placements, and Tag rows remain virtualized

#### Scenario: Regenerate the gallery
- **WHEN** screenshot generation runs twice from unchanged source and fixtures
- **THEN** all 56 hashes match and supporting frames show bulk distribution plus Employee placement navigation

### Requirement: Validation covers catalog ordering and Unit grouping
Repository validation SHALL cover atomic pointer and keyboard Tag moves, filtered insertion and
cancellation, scrollable nested color presets, conditional dated counts, strict grouping state,
earliest-Tag grouping, boss placement, View-local history and copying, manual and Live membership,
ordered output, revisioned server persistence, authorized refresh, accessibility, localization, and
bounded derivation. The 56-frame gallery SHALL include View settings with default-enabled grouping
and Tag cloud switches, distribution colors, and catalog rows with leading reorder handles. README
SHALL retain nine featured frames.

#### Scenario: Validate ordered presentation in the production runtime
- **WHEN** authorized users reorder Tags and toggle View grouping in browser validation
- **THEN** catalog and Employee Tag surfaces retain global sequence, each Employee appears once in expected DOM and PNG order, and PostgreSQL reload preserves the committed result without unexpected diagnostics

#### Scenario: Validate the current-only document boundary
- **WHEN** a View omits settings or supplies invalid settings
- **THEN** strict command validation rejects the complete candidate without mutation and no runtime migration is attempted

#### Scenario: Regenerate settings and catalog frames
- **WHEN** the gallery is generated twice from unchanged source and fixtures
- **THEN** all 56 PNG hashes match and the settings frame shows View display switches and distribution colors

### Requirement: Validation covers reference-aware placements and reliable Editor controls
Browser and unit coverage SHALL exercise ordinary/reference placement eligibility, live mode changes, full-row pointer sorting, gaps, auto-scroll, cancellation and peer replacement, independent layout buttons, and exact unique subtree counts in the authenticated server runtime. The maintained 56-frame gallery SHALL remain deterministic and be visually reviewed. The 20,000 Employee and 4,000 Unit bounds SHALL remain covered without organization writes during drag preview or eager per-row membership scans.

#### Scenario: Validate the refined interactions
- **WHEN** the complete repository checks and the production browser suite runs
- **THEN** placement maps, drag completion, direction history, and hierarchy counts match the requirements without unexpected diagnostics

#### Scenario: Regenerate the gallery
- **WHEN** all 56 PNGs are generated twice from unchanged source and fixtures
- **THEN** their hashes match and each frame passes visual review

### Requirement: View settings receive end-to-end verification
Documentation and the deterministic gallery SHALL cover View settings, cloud visibility, and
custom distribution colors. Validation SHALL exercise isolated history, View copying, Unit Paste,
strict state boundaries, live-tab synchronization, canvas/PNG agreement, and the maintained scale.

#### Scenario: Review the gallery
- **WHEN** screenshots are generated
- **THEN** the View settings dialog is represented, every PNG is visually reviewed, and repeated generation has identical hashes

#### Scenario: Convert the configured database offline
- **WHEN** the explicitly authorized current database is converted with its process stopped
- **THEN** a consistent backup precedes production validation and one revision-incrementing transaction, failure leaves the original unchanged, already-current data is a no-op, and no database or temporary tool enters Git

### Requirement: Gallery demonstrates canvas tools and complete View export
The deterministic 56-frame gallery SHALL keep its existing frame count while updating the featured
Editor frame to show the tools surface and representative Text, Sticker, embedded Image, and curved
Arrow elements. The Editor image-export and image-settings frames SHALL show the complete View
preview, selected density, actual dimensions, and shared settings using obviously synthetic embedded
content.

#### Scenario: Generate the updated gallery twice
- **WHEN** the maintained screenshot workflow runs twice from the same clean production state
- **THEN** every PNG is visually valid, the second run has identical hashes, no real organization or remote image appears, and the catalog still contains exactly 56 frames

### Requirement: Canvas interaction retains large-Editor bounds
Automated checks SHALL cover canvas-element spatial queries, dependency resolution, frame-coalesced
previews, image validation, the authenticated production runtime, and full/scoped PNG output while preserving the
20,000-Employee and 4,000-Unit target.

#### Scenario: Interact with a large annotated Editor
- **WHEN** pointer preview or anchor snapping runs in a large Editor with canvas elements
- **THEN** it examines bounded nearby spatial candidates, updates only the affected dependency closure, and performs no persistent write until one final commit

### Requirement: Browser and gallery checks cover organization color reuse and refined tool glyphs

Automated server checks SHALL verify Used colors across every remaining shared picker consumer, including inactive-View sources, alpha variants, atomic Apply/Cancel behavior, keyboard operation, narrow width, and RTL. The maintained deterministic gallery SHALL show the Used colors section and refined Arrow and Image icons without increasing its 56 scenarios.

#### Scenario: Validate every shared picker consumer
- **WHEN** browser validation opens Tag, distribution, Text, Sticker, and Arrow color controls
- **THEN** each exposes the same organization-wide Used colors and reuses a swatch only through Apply

#### Scenario: Validate refined toolbar icons
- **WHEN** browser validation inspects the Editor tool surface
- **THEN** the Arrow SVG has one cubic path plus a filled end triangle, the Image tool uses the rounded photo glyph, and both retain their accessible names

#### Scenario: Regenerate maintained screenshots
- **WHEN** the 56-frame gallery is generated twice from unchanged source
- **THEN** affected color-picker and Editor frames show the current section and icons and both SHA-256 manifests match

### Requirement: Validation covers Editor Unit row spacing

Unit and browser validation SHALL cover first, middle, and last Employee/Staffing Slot rows, variable Tag heights, virtualization, collapse, attachments, DOM/PNG agreement, and the authenticated production runtime. The deterministic gallery SHALL retain its existing 56 scenarios while showing the current row rhythm.

#### Scenario: Validate the production runtime
- **WHEN** authenticated server browser checks inspect a mixed expanded Unit
- **THEN** computed row bounds contain only interior four-pixel intervals and interaction geometry remains aligned

#### Scenario: Regenerate Editor evidence
- **WHEN** the 56-frame gallery is generated twice from unchanged source and fixtures
- **THEN** affected Editor and Image-export frames show matching spacing and both SHA-256 manifests match

### Requirement: Advanced fields and paste arbitration are regression tested
Automated checks SHALL cover exact state parsing, definition and value validation, filters, Template and JSON output, Calendar indexing, accessible switches, custom-option commits, and keyboard paste event ordering while retaining the 20,000 Employee and 4,000 Unit target.

#### Scenario: Run the publication checks
- **WHEN** the full repository validation lifecycle runs
- **THEN** advanced-field workflows and single-paste behavior pass in the authenticated server runtime without console, resource, localization, or privacy failures

### Requirement: Screenshot gallery covers Employee display formats
The deterministic gallery SHALL remain exactly 56 PNG files. The primary Employee-model frame SHALL
show the icon-labeled Display tab, flat format sections, numeric line-gap inputs, per-format Reset
actions, a rich native preview, the Markdown selection menu, and no Display Save button. Existing
Value and Template frames SHALL continue to cover Model. Repeated unchanged generation MUST produce
identical hashes.

#### Scenario: Generate the Employee model gallery
- **WHEN** the maintained gallery is generated twice from unchanged source
- **THEN** all 56 PNG hashes match and the Employee-model frames cover live Markdown Display editing, Reset actions, numeric gaps, and the existing Model workflows

### Requirement: Maintained validation covers unified Employee inline layout
The deterministic gallery and browser suite SHALL retain the maintained scenario count and cover
complete username and email suffixes, actual-font Markdown measurement, one universal Tag surface,
long multilingual Tag fragments, dated and counted suffix insets, adjacent formatted Employee
content, both PNG format inputs, Editor geometry, virtualized Tag controls, catalog drag previews,
Calendar, and Unit Tag footers. Two unchanged gallery runs MUST produce identical hashes.

#### Scenario: Regenerate unified layout frames
- **WHEN** the maintained gallery is generated twice after the shared layout change
- **THEN** every one of the 56 hashes matches and affected frames show complete identity text plus aligned DOM and PNG Tag geometry

#### Scenario: Exercise multilingual measurement
- **WHEN** browser validation renders Latin, Cyrillic, Arabic, CJK, emoji, Markdown marks, dates, and counts across supported surfaces
- **THEN** no final glyph is clipped and every Tag suffix retains the exact shared trailing inset

### Requirement: Simplified export controls retain deterministic coverage
Browser smoke tests and the maintained 56-frame gallery SHALL cover the recognizable Arrow icon,
all-assignment Template output, both transient line filters, fixed-density PNG output, simplified
image settings, and the shared solid-background color dropdown in the authenticated production runtime. Gallery
generation SHALL remain deterministic and SHALL add or remove no frames.

#### Scenario: Validate simplified exports
- **WHEN** the full repository validation workflow runs
- **THEN** the authenticated server runtime exercises the updated Template and PNG surfaces without obsolete row-mode, density, title, or output-font controls

#### Scenario: Preserve the gallery contract
- **WHEN** screenshots are generated twice from the same commit
- **THEN** exactly 56 PNG files are produced with matching hashes and every updated image is visually reviewed

### Requirement: Staffing Slot delivery has deterministic Editor evidence

Browser validation SHALL cover named and unnamed Staffing Slots in manual and Live Units, create/edit/delete, one-slot and selected-slot movement, Tags, strict State, selection, anchors, Unit/View copy, Slot-first ordering, zero-filtered summaries, Rose surfaces, collapse, virtualization, Undo/Redo, and DOM/PNG parity in the authenticated production runtime. The maintained 56-frame gallery SHALL show the revised Editor without adding a scenario and SHALL remain deterministic across two runs.

#### Scenario: Validate Staffing Slot workflows
- **WHEN** authenticated server browser checks exercise mixed Unit hierarchies with zero and nonzero summary values
- **THEN** Slot lifecycle, ordering, surface, summary visibility, and geometry pass while Units and Employee-oriented surfaces remain unchanged

#### Scenario: Regenerate maintained screenshots
- **WHEN** the 56-frame gallery is generated twice from unchanged source and fixtures
- **THEN** every PNG is visually inspected and both SHA-256 sets are identical

### Requirement: Validation covers empty Unit action containment

Repository validation SHALL cover expanded empty manual and Live Units, collapsed geometry, zoomed DOM containment, action accessibility, hierarchy spacing, anchors, and DOM/PNG agreement in the authenticated production runtime. The deterministic gallery SHALL remain exactly 56 PNG files.

#### Scenario: Validate the production runtime
- **WHEN** authenticated server browser checks render empty manual and Live Units at ordinary and enlarged zoom
- **THEN** every empty-state child remains within its Unit border without clipping external connection or child-Unit controls

#### Scenario: Regenerate maintained screenshots
- **WHEN** the 56-frame gallery is generated twice from unchanged source and fixtures
- **THEN** every PNG passes visual review and both SHA-256 manifests are identical

### Requirement: Validation covers compact Unit content spacing

Repository validation SHALL cover one-line and two-line Unit summaries, Employees, Staffing Slots, Manual and Live empty states, collapsed geometry, zoomed DOM spacing, hierarchy placement, anchors, and DOM/PNG agreement in the authenticated production runtime. The deterministic gallery SHALL remain exactly 56 PNG files.

#### Scenario: Validate the production runtime
- **WHEN** authenticated server browser checks render Units with one or two summary lines at ordinary and enlarged zoom
- **THEN** the last summary line and following content use the same eight-pixel interval while row geometry, empty-state containment, and external controls remain correct

#### Scenario: Regenerate maintained screenshots
- **WHEN** the 56-frame gallery is generated twice from unchanged source and fixtures
- **THEN** every PNG passes visual review and both SHA-256 manifests are identical

### Requirement: Container tooling is reproducible
The development and CI toolbox SHALL pin Node, pnpm, PostgreSQL, browser, and OpenSpec versions through
tracked image and lock inputs. Docker and Git alone SHALL remain sufficient for development and
validation through the launcher. A root justfile SHALL expose development, build, test, validation,
screenshot, migration and specification tasks without requiring a host JavaScript package manager.
The development launcher SHALL reconcile stale disposable dependency volumes without an interactive
prompt or application restart loop.

#### Scenario: Validate a clean checkout
- **WHEN** a contributor initializes `.env` and runs the documented Compose validation entry point
- **THEN** the pinned toolbox executes the complete repository checks without host Node or pnpm

#### Scenario: Start after a dependency graph change
- **WHEN** a contributor runs `just dev` after tracked dependency inputs have changed while an older
  project-scoped dependency volume exists
- **THEN** pnpm refreshes the disposable volume non-interactively and the development application
  reaches readiness without deleting PostgreSQL or Backup data

#### Scenario: Discover commands
- **WHEN** a contributor invokes just without arguments
- **THEN** it lists the available recipes without requiring environment files or starting services

#### Scenario: Run checks or build
- **WHEN** a contributor runs lint, typecheck, unit tests or the production build through just
- **THEN** only the toolbox is required and errors fail the recipe

#### Scenario: Run a filtered browser suite
- **WHEN** a contributor passes filters with spaces or shell metacharacters
- **THEN** just forwards them as literal arguments to the isolated validation runtime
- **AND** the launcher cleans temporary resources on success, failure or interruption

#### Scenario: Validate the command surface
- **WHEN** static CI runs
- **THEN** it exercises the justfile with the pinned command runner and preserves service-free checks

### Requirement: Server and image validation cover delivery
Core CI SHALL run static and dependency-security checks for every change and, when affected runtime
or browser evidence is selected, start ephemeral PostgreSQL and exercise the selected Setup/Login,
authorization, persistence, output, or locale scenarios. Checked migration, production build,
publication, and image checks SHALL run when their inputs change. Full Regression SHALL additionally
run every browser scenario, migration/restart proof, production image inspection, large-model timing,
and two complete 56-frame gallery passes.

#### Scenario: Validate an ordinary pull request or main commit
- **WHEN** Core CI runs
- **THEN** all static, unit, security, affected runtime, key browser, build, and publication checks pass without publishing an image

#### Scenario: Validate a release candidate
- **WHEN** Full Regression runs for a Release Please PR
- **THEN** every browser, performance, migration, image, locale, gallery, OpenSpec, and publication-safety check passes before release merge

### Requirement: Release automation is part of the closed lifecycle
The delivery lifecycle SHALL include Release Please configuration, a passing release PR, public GHCR
multi-platform publication, SBOM and provenance verification, and an anonymous pull check for a
stable release. Publication failure SHALL be reported without claiming the lifecycle is complete.

#### Scenario: Deliver the first stable release
- **WHEN** the archived implementation reaches synchronized `main`
- **THEN** the generated `v1.0.0` release PR is verified and merged and its GitHub Release and public image tags are confirmed

### Requirement: Changed validation is explanatory and conservative
The repository SHALL provide a changed-file validation stage that compares the merge base plus
staged, unstaged, and untracked paths, runs every non-networked inexpensive gate, and selects owned
runtime, browser-domain, screenshot, migration, dependency-audit, publication, and image feedback.
The stage MUST print selected and skipped gates with reasons. An unavailable base or unknown product
path MUST select all Core domains; validation-infrastructure changes MUST select Full Regression.
Its Compose wrapper MUST isolate and clean stateful validation.

#### Scenario: Validate a documentation-only change
- **WHEN** only known documentation and OpenSpec paths changed
- **THEN** Fast validation runs while runtime, browser, screenshot, migration, audit, and image feedback are explicitly skipped

#### Scenario: Validate an unknown product path
- **WHEN** the planner receives an application path without an owned domain rule
- **THEN** it selects production build, runtime probe, and every Core browser domain without selecting Full Regression

#### Scenario: Validate orchestration itself
- **WHEN** validation, browser discovery, screenshot selection, or CI orchestration changes
- **THEN** the local plan selects Full Regression and explains that the evidence mechanism changed

### Requirement: Complete validation remains authoritative
Core CI SHALL be the required ordinary pull-request and main gate. Full Regression SHALL remain the
authoritative exhaustive evidence and run nightly, by manual dispatch, and for Release Please pull
requests. It MUST run the full unit suite, every browser and performance scenario, two complete
56-image gallery passes with matching SHA-256 manifests, migration-backed runtime checks, production
build and publication scanning, and production image inspection.

#### Scenario: Core skips unrelated detailed scenarios
- **WHEN** affected Core validation completes with regression scenarios or screenshots skipped
- **THEN** the required ordinary gate succeeds from its declared evidence and the next Full Regression still executes every exhaustive gate

#### Scenario: Prepare a release
- **WHEN** a Release Please pull request is opened or updated
- **THEN** Full Regression runs and must pass before the release pull request is merged

#### Scenario: Run scheduled evidence
- **WHEN** the nightly schedule or a maintainer dispatch starts Full Regression
- **THEN** it ignores affected-path selection and executes the complete matrix

### Requirement: Full browser coverage uses isolated shards
Full Regression SHALL distribute browser scenarios across bounded shards only when every shard owns
an isolated PostgreSQL database, application runtime, migration run, session set, browser process,
and storage paths. Tests inside one shard SHALL remain serial. Core and ordinary local browser
execution SHALL use one worker unless explicitly assigned an isolated shard.

#### Scenario: Run Full Regression shards
- **WHEN** nightly, manual, or release Full Regression executes the browser suite
- **THEN** every Core, regression, authorization, persistence, localization, and performance scenario runs exactly once across isolated shards

#### Scenario: Run the ordinary local browser command
- **WHEN** a contributor runs affected browser validation without sharding
- **THEN** Playwright uses one worker and executes only selected domain tags against the isolated validation database

### Requirement: Validation reports comparable timing evidence
Repository validation SHALL report command and stage wall time, success or failure, and the selected
plan without recording organization values or credentials. CI SHALL retain stable evidence job names
and one aggregate validation result.

#### Scenario: Compare validation revisions
- **WHEN** staged or complete validation finishes
- **THEN** its log contains durations and gate results that can be compared with a prior commit while containing no application data

### Requirement: Stateful browser scenarios reserve bounded cleanup time
Browser scenarios that mutate shared test state MUST keep their product assertions under the normal
scenario deadline and MUST reserve a separate bounded cleanup interval for baseline restoration.
Cleanup failure MUST fail the scenario without leaving later tests to run against partial state or
an active maintenance operation.

#### Scenario: Assertions finish near the scenario deadline
- **WHEN** a stateful browser scenario enters mandatory cleanup after consuming most of its assertion budget
- **THEN** baseline restoration receives its bounded cleanup interval and later tests start from the validated baseline

#### Scenario: A product assertion exceeds its deadline
- **WHEN** the scenario body reaches the product assertion timeout
- **THEN** the scenario remains failed while its bounded cleanup is still allowed to restore the baseline

### Requirement: Screenshot capture waits for observed visual stability
Maintained screenshot capture SHALL wait for bundled fonts and embedded images, disable transient
animation, and require two consecutive bounded visual samples before accepting a PNG. Ordinary
small-delta pixels and explicitly marked raster-noise regions MUST retain independent 256-pixel
budgets. Affected validation SHALL generate selected committed frames once and fail on a remaining
repository diff. Full Regression SHALL generate all 56 frames twice and compare every SHA-256 hash.

#### Scenario: Capture affected frames
- **WHEN** Changed or Core validation selects visual modules or IDs
- **THEN** only those frames are generated once and committed screenshots remain unchanged after comparison

#### Scenario: Stable resources replace a fixed delay
- **WHEN** fonts and images become ready and two consecutive samples match
- **THEN** capture proceeds immediately without waiting for a fixed per-frame sleep

#### Scenario: Late visual update is not accepted
- **WHEN** a frame changes after the first sample beyond either bounded pixel category
- **THEN** capture continues sampling within the bounded attempt limit instead of storing the unstable frame

#### Scenario: Independent bounded noise categories
- **WHEN** ordinary antialiasing and a declared raster-noise region each remain within 256 changed pixels
- **THEN** neither category consumes the other category's allowance and the visual samples match

#### Scenario: Frame never stabilizes
- **WHEN** no consecutive visual samples match within the bounded attempt limit
- **THEN** capture fails with the scenario identifier and retains final diagnostic samples

#### Scenario: Full deterministic evidence
- **WHEN** Full Regression runs from unchanged source and fixtures
- **THEN** both complete 56-frame passes match each other and the committed gallery

### Requirement: Maintained validation audits repository hygiene and locked dependencies
The repository SHALL provide deterministic checks for architecture boundaries, cycles, dead tracked
source, generated or sensitive artifacts, obsolete current-runtime contracts, and locked dependency
advisories. Dependency auditing SHALL run in Core and Full CI and in local Changed validation when
manifest or lock inputs change. It MUST NOT run in the application or transmit organization data,
credentials, or deployment configuration.

#### Scenario: Run local Fast validation
- **WHEN** maintained Fast validation runs for an ordinary source change
- **THEN** architecture, cycles, dead source, current documentation, tracked artifacts, and publication boundaries are checked without a registry request

#### Scenario: Audit dependencies in CI
- **WHEN** Core or Full CI runs, or a local dependency input changes
- **THEN** the complete locked graph is checked at the configured failing severity

#### Scenario: Detect a vulnerable production package
- **WHEN** the installed locked dependency graph contains a failing advisory
- **THEN** validation fails with package and advisory metadata without printing secrets or organization data

#### Scenario: Review a possible dead file
- **WHEN** static analysis identifies a file without an import consumer
- **THEN** it is removed only after command, configuration, declaration-companion, build, and test consumers are also excluded

### Requirement: Local stateful validation cannot mutate configured organization data
The maintained local changed-path and deterministic-gallery validation SHALL run browser, fixture,
authentication, and runtime checks in a dedicated Compose project with temporary bind-backed
PostgreSQL and Backup directories. They MUST NOT connect to, authenticate against, migrate, or
replace the configured development organization, and cleanup MUST remove the temporary data after
the run.

#### Scenario: Validate a change beside an existing development organization
- **WHEN** a developer runs changed-path validation with a configured PostgreSQL organization
- **THEN** all stateful checks use the isolated validation database and the configured organization remains byte-for-byte unchanged

#### Scenario: Interrupt changed-path validation
- **WHEN** validation succeeds, fails, or receives an interrupt
- **THEN** validation containers stop and their temporary PostgreSQL and Backup directories are removed without stopping the ordinary development project

#### Scenario: Verify the complete gallery locally
- **WHEN** a developer runs the supported two-pass gallery command
- **THEN** both passes use an isolated temporary organization and leave the configured development organization unchanged

#### Scenario: Run the complete local browser matrix
- **WHEN** changed validation selects every maintained browser spec without a CI shard
- **THEN** each spec runs serially in a fresh Chromium process against the same isolated validation database, while every scenario still executes exactly once

### Requirement: PNG content visibility has migration and deterministic visual evidence
Repository validation SHALL cover exact UI parsing, PostgreSQL migration of existing account and
bootstrap UI JSON, account projection, semantic Tag filtering, complete Staffing Slot suppression,
attachment reachability, both PNG dialogs, access-subject changes, six locales, RTL, and the 20,000
Employee / 4,000 Unit target. The maintained gallery SHALL remain exactly 56 PNG files and SHALL be
deterministic across two complete generations.

#### Scenario: Validate the current UI shape
- **WHEN** migration `0004` runs against the immediately preceding schema
- **THEN** every account and bootstrap UI row receives empty Tag exclusions and visible Staffing Slots
- **AND** the production parser accepts the result after first and repeated startup

#### Scenario: Validate image output twice
- **WHEN** the maintained gallery is generated twice after the change
- **THEN** all 56 PNG files have identical SHA-256 hashes and the image-export frame shows the new controls

### Requirement: Unpatched development advisories remain bounded and reviewable
Validation SHALL allow a temporary dependency advisory exception only when its advisory ID,
package, complete dependency path, dev-only classification, missing patched version, and review
date all match a tested repository rule. Every other moderate-or-higher advisory SHALL continue to
fail validation.

#### Scenario: Audit the current OpenSpec dependency
- **WHEN** the package audit reports `GHSA-vfj7-8cjw-p6xm` only through the exact OpenSpec development path before 2026-11-05 and no patched release exists
- **THEN** validation records the temporary exception and continues

#### Scenario: Reject drift or an expired exception
- **WHEN** the advisory reaches production, changes dependency path, gains a patched version, or reaches its review date
- **THEN** validation fails and requires an explicit dependency upgrade or security review

### Requirement: Runtime dependencies follow validation scope

Fast and the standalone dependency audit SHALL run without starting database or migration services.
Stateful browser and gallery jobs SHALL use the built production application with isolated storage
and bounded readiness checks. Dedicated runtime jobs MUST exercise development startup separately.

#### Scenario: Run static CI

- **WHEN** a clean checkout runs the static job
- **THEN** the toolbox executes Fast and the dependency audit without initializing PostgreSQL

#### Scenario: Run browser or gallery evidence

- **WHEN** a browser or screenshot job starts
- **THEN** the checked-out application is built, migrations complete, and the production server is healthy before tests run
- **AND** failure or cancellation releases the isolated runtime without affecting configured storage

### Requirement: Observable stores share one compatible runtime

The UI SHALL use one MobX runtime compatible with its React bindings and preserve the existing
observation depth of store values.

#### Scenario: Replace a store reference
- **WHEN** an action replaces a reference-tracked value
- **THEN** observers see the new value without recursively converting its nested data

### Requirement: React and its renderer stay in sync

The UI SHALL resolve React and React DOM at the same version and use compatible type declarations.

#### Scenario: Upgrade the renderer
- **WHEN** the UI dependencies are installed from the lockfile
- **THEN** the React and React DOM runtime versions match and the UI passes type checking

### Requirement: Fast development and explicit cache control

The launcher SHALL reuse current development images, support forced rebuild, stop and clean,
and default to Turbopack with a webpack fallback. The launcher MUST preserve validation coverage.

#### Scenario: Change a dependency input
- **WHEN** the lockfile, workspace settings, manifest or build recipe changes
- **THEN** development builds current images before startup and aborts if the build fails

#### Scenario: Stop or clean
- **WHEN** the developer stops services or explicitly cleans development caches
- **THEN** stopping preserves caches and cleaning removes only disposable project volumes
- **AND** neither command removes external database or backup data

#### Scenario: Unsupported compiler
- **WHEN** a launcher request specifies an unsupported compiler
- **THEN** the launcher rejects it before starting services

#### Scenario: Restore a warm compiler cache on a hosted runner
- **WHEN** a prior build has a matching cache
- **THEN** the runner restores the cache before any Compose mount can create root-owned output

#### Scenario: Prepare the large Editor after a cold navigation
- **WHEN** the saved Editor tab opens with 20,000 Employees and 4,000 Units
- **THEN** validation waits for the selected tab and canvas before measuring interactions
- **AND** setup and measurement failures both trigger bounded baseline restoration
- **AND** the structural checks and interaction timing limits remain in force

### Requirement: Current transfer scenarios agree across capabilities
Fast validation SHALL identify current specifications that call for removed Employee transfer forms, mappings or review steps. Explicit absence requirements and historical change records MUST remain valid.

#### Scenario: Review a conflicting workflow
- **WHEN** a current scenario requires a mapped upload or its review screen
- **THEN** the contract check reports the source path and the conflicting text without modifying any files

### Requirement: Product modules have checked ownership and explainable feedback
Repository tools SHALL expose module ownership, capability references, focused tests, dependency impact and structural complexity through Just. Fast SHALL reject unclassified production sources and dependencies on private code of a different encapsulated module. The planner SHALL include declared dependent feedback and retain wider evidence when classification is unknown.

#### Scenario: Trace a View control
- **WHEN** a contributor requests impact for the View toolbar
- **THEN** the plan includes Editor and state scenarios and Editor screenshots

#### Scenario: Trace audit changes
- **WHEN** the audit log UI changes
- **THEN** feedback includes access tests and Administration screenshots

#### Scenario: Reject incomplete ownership
- **WHEN** a production source has no known layer or module
- **THEN** Fast identifies the source and fails without changing it

#### Scenario: Ask for an unknown module
- **WHEN** a context or focused test request names an unknown module
- **THEN** the command exits unsuccessfully without running an unrelated suite

### Requirement: UI styles use one Tailwind compiler version
The UI workspace and its PostCSS adapter SHALL resolve the same Tailwind CSS version from the frozen dependency tree.

#### Scenario: Update the PostCSS adapter
- **WHEN** a dependency update installs a different compiler version under the adapter
- **THEN** the dependency regression check fails until the workspace resolves the same version

### Requirement: Measure completed editor writes
The large Editor test SHALL record numeric commit preparation and response times, request bytes, full model rebuilds and history snapshot counts alongside existing samples. Deterministic bounds SHALL apply independently of runner speed.

#### Scenario: Commit a long text
- **WHEN** typing ends and the user commits a draft
- **THEN** the test verifies a single acknowledged write and checks the recorded bounds

### Requirement: Verifiable module entry points
Production architecture checks SHALL resolve directory imports to tracked TypeScript entry files and include them in layer and cycle validation. Editor placement and history helpers, canvas parsing and backup transfer details SHALL live behind module entry points. Public behavior, file format and transactions SHALL remain unchanged.

#### Scenario: Directory imports
- **WHEN** a production import names a directory containing an index file
- **THEN** the graph includes the edge and detects any cycle or layer violation

#### Scenario: Focused changes
- **WHEN** a maintainer edits an extracted helper
- **THEN** the module map selects its owner and the affected tests

### Requirement: Public product landing page
The project SHALL publish a localized marketing site from main at the repository Pages path. It SHALL offer an illustrated introduction, a keyboard-accessible gallery of synthetic product screenshots and a working installation path. All page resources SHALL be local. The artifact SHALL contain only explicitly selected public files. The authenticated application SHALL remain a separate server deployment.
The site SHALL use the application's light and dark palettes, local Noto Sans typography and teal selection controls. The README and site SHALL share an illustration in the style of the product editor.

#### Scenario: Explore the product
- **WHEN** a visitor opens the project URL on desktop or mobile
- **THEN** the visitor can explore product images, expand and dismiss previews, and reach installation, documentation and source without connecting to an installation

#### Scenario: Publish a change
- **WHEN** main changes a landing asset
- **THEN** the dedicated workflow checks and uploads only the static public files and limits deployment to main
- **AND** the site includes no application export, organization documents, credentials, analytics or calls to product APIs

#### Scenario: Recognize the product
- **WHEN** a visitor compares the README, the tour and the editor
- **THEN** the overview uses the editor's dotted canvas, connected unit cards, employee initials and tag fills
- **AND** the current preview is identifiable in the tour navigation on desktop and narrow screens

#### Scenario: Navigate the simplified site
- **WHEN** a visitor opens the page
- **THEN** the header offers the brand, documentation, theme, language and repository controls without a source badge, installation or release links
- **AND** the introduction leads directly to the preview without action buttons
- **AND** the page ends at the gallery without a footer or installation dialog
- **AND** visitors can reach setup instructions through the documentation and repository links even without scripts

#### Scenario: Choose language and appearance
- **WHEN** a visitor chooses English, Simplified Chinese, Russian, Spanish, French or Arabic
- **THEN** copy, controls, metadata, accessibility labels, the example chart and dialogs update in place, preserving the selected preview
- **AND** Arabic uses right-to-left navigation while captured images and chart geometry remain stable
- **WHEN** a visitor chooses light, dark or system appearance
- **THEN** the entire site including the example chart follows that mode and only system mode follows subsequent OS changes
- **AND** explicit choices persist independently of account settings when storage is available, with browser language, English fallback and system appearance as defaults

### Requirement: Isolated HR integration test kit
The development toolbox SHALL simulate ZUP, ERP and Accounting directory reads and personnel changes with fictional data, independently of production.

#### Scenario: Replay staffing changes
- **WHEN** a contributor selects a profile, applies a hire, transfer, role change, termination, rehire or cancellation and pages through the data
- **THEN** stable people and assignments reflect only accepted actions, and reset restores deterministic state

#### Scenario: Reject an invalid action
- **WHEN** an action is invalid or a dialog is abandoned
- **THEN** data remains unchanged

#### Scenario: Exercise failure handling
- **WHEN** a contributor selects an outage, truncated response or schema change
- **THEN** only the selected profile simulates that failure and CI can exercise the same protocol locally

#### Scenario: Inspect a live schema
- **WHEN** an operator explicitly requests a metadata check
- **THEN** the probe reports only structural diagnostics and never persists response data or credentials

### Requirement: Third-party wire identifiers
The public scanner SHALL allow an isolated dictionary of 1C protocol identifiers. Product copy SHALL remain in message catalogs.

#### Scenario: Check wire names
- **WHEN** a dictionary entry is prose or contains an invalid identifier
- **THEN** validation fails
