# Screenshots

The screenshot catalog is generated from the production application and declared in
`docs/screenshot-demo.json`. The README shows the nine featured module frames; this page covers all 56
current scenarios. Every scenario uses synthetic data, a fixed clock, local fonts, reduced motion,
and no external requests.

Generate reference files with `just gallery` on ARM64. Both GitHub gallery
jobs use the same Linux ARM64 rendering target. Chromium repaints entire tiles to keep rotated
canvas edges consistent across captures. Keep the exact PNG comparison when investigating
differences from another architecture.

The production server suite authenticates a synthetic Super Administrator and resets PostgreSQL
through protected organization/UI endpoints before each workflow. Every page is monitored for
unexpected console warnings and errors, uncaught page errors, failed application requests, and
failing same-origin resources. Changed validation selects manifest modules and creates them once;
the pass must leave committed PNGs unchanged. Select exact IDs with
`just screenshots-ids editor-image-export`. Run `just gallery` for the Full two-pass check,
inspect both themes and all six languages including Arabic RTL, and compare hashes. Before each
capture, the harness waits for bundled fonts (including deferred editor fonts where used) and
embedded images. It requires two consecutive pixel samples to match. An unstable frame fails with diagnostic samples instead of relying on a fixed
delay.

## Product tour

The [public tour](https://iwonz.github.io/org-tools/) opens with an original example chart.
The same illustration appears in the README. Its dotted canvas, unit cards, employee initials
and tags follow the editor. The public site localizes the shared diagram and adapts it to
the active palette. The README retains its English illustration. The 56 captured screens
remain as recorded, independent of tour preferences.
The gallery ends the page. Visitors can find setup instructions through Docs or GitHub in the header.
The six gallery links in `docs/landing/index.html` select existing manifest images. Update
`scripts/build-landing.mjs` together with those links when changing the selection.
The website and README badges use local assets. The site bundles Latin and Cyrillic
Noto Sans, Noto Sans Arabic and Noto Sans SC subsets and their licenses from the product's
existing Fontsource packages.
When updating the product palette or font, check the local files against the application with
`just test no-pages-runtime` and review the tour on narrow and wide screens.

## Authentication

### Account sign in

[![Account sign in](screenshots/demo-authentication.png)](screenshots/demo-authentication.png)

The example shows email and password alongside three enabled OIDC providers.
The Registration tab in Administration controls password signup, pending requests and OIDC providers.
Inspect the provider dialog, its copyable callback and per-product instructions, and the Sign-in
methods dialog in the account menu. The administrator factor workflow runs separately on a
disposable deployment without trace recording. Never capture its QR image, setup key, recovery list or codes. Named providers show local product logos on all three surfaces.
The login scenario checks that the Org Tools monogram matches the browser icon and decodes
all four images before capture. Only the provider icons allow small antialiasing differences
within their individual boxes.
The Authentik, Authelia, Logto and Keycloak SVGs come from
[Dashboard Icons](https://github.com/homarr-labs/dashboard-icons/tree/main/svg) with the
[bundled license](../apps/ui/public/providers/LICENSE.txt). Auth0 and OpenID marks use Simple Icons
through React Icons. Product names and marks belong to their owners and identify integrations.

The centered heading keeps the field labels and values aligned to logical start.

Capabilities: Email and password, OIDC providers, Product logos.

## Administration

### Users

[![Administration users](screenshots/demo-administration.png)](screenshots/demo-administration.png)

Open Administration from the Super Administrator profile menu, then create linked accounts, assign
roles and direct grants, and revoke or deactivate access. Icon-bearing tabs align to logical start.

Capabilities: User lifecycle, Employee identity, Roles, Direct grants.

### Roles

[![System roles](screenshots/feature-access-roles.png)](screenshots/feature-access-roles.png)

Compare the two fixed system roles and review their account counts.

Capabilities include Employee baseline permissions and Super Administrator access.

### Audit

[![Security audit](screenshots/feature-administration-audit.png)](screenshots/feature-administration-audit.png)

Review events by UTC day, account, action and outcome. Expand a row for targets and correlation ID.

Capabilities: Actor identity, Day groups, Filters, Pagination, Correlation IDs.

## Theme

### Dark theme dialog

[![Dark theme dialog](screenshots/demo-theme.png)](screenshots/demo-theme.png)

Choose Light, Dark, or System appearance from Theme in the sidebar footer. The account menu
sits above navigation. Both themes use graphite neutrals and teal for active
controls, selection and focus. The editor uses the light theme’s teal for manager badges and links
in PNG exports. Tag and drawing colors follow the document.

Capabilities: Dark theme, Light option, System option, Expanded sidebar.

### Light shell and expanded navigation

[![Light shell and expanded navigation](screenshots/feature-theme-light-shell.png)](screenshots/feature-theme-light-shell.png)

Inspect the account and role, direct section labels, Collapse action and floating canvas tools.

Capabilities: Light theme, Expanded sidebar, Module labels, Local actions.

## Language

### Six-language selector

[![Six-language selector](screenshots/demo-language.png)](screenshots/demo-language.png)

Choose among all six bundled UN-language catalogs with local decorative flags in a compact modal selector.

Capabilities: Six locales, In-place switching, Localized navigation, Persistent locale.

### Arabic RTL interface

[![Arabic RTL interface](screenshots/feature-language-arabic-rtl.png)](screenshots/feature-language-arabic-rtl.png)

Inspect the mirrored Arabic shell and six-language modal while Editor geometry remains
direction-stable.

Capabilities: Arabic locale, RTL shell, Selected indicator, Stable modal geometry.

## Teams

### Team hierarchy and roster

[![Team hierarchy and roster](screenshots/demo-teams.png)](screenshots/demo-teams.png)

Browse the edge-aligned hierarchy, selected path, searchable roster count, and one contiguous direct
and descendant Employee roster with tags and row actions but no redundant section headings.

Capabilities: Nested Teams, Search and counts, Unified roster, Employee actions.

### Create a manual Team

[![Create a manual Team](screenshots/feature-teams-create-manual.png)](screenshots/feature-teams-create-manual.png)

Create a root Team with manual membership and configure its identity and structure.

Capabilities: Create Team, Manual membership, Root hierarchy.

### Configure a Live Team

[![Configure a Live Team](screenshots/feature-teams-create-live.png)](screenshots/feature-teams-create-live.png)

Build dynamic membership from Employee birthday, position, tags, and source Team rules.

Capabilities: Live membership, Birthday filters, Position filters, Tag filters, Source Teams.

### Edit Team assignments

[![Edit Team assignments](screenshots/feature-teams-edit.png)](screenshots/feature-teams-edit.png)

Edit a Team, select its boss, and manage Employee positions and membership assignments.

Capabilities: Edit Team, Boss assignment, Membership, Per-Team positions.

## Employees

### Employee catalog

[![Employee catalog](screenshots/demo-employees.png)](screenshots/demo-employees.png)

Search the complete Employee catalog and use tag, edit, delete, contact, and Team context actions.

Capabilities: Virtualized catalog, Search and counts, Tags, Contact links, Row actions.

### Compound Employee filters

[![Compound Employee filters](screenshots/feature-employees-filters.png)](screenshots/feature-employees-filters.png)

Compose birthday, gender, position, tag, Team, and text criteria with visible match counts. The Tag
section demonstrates complete-catalog Select all and Deselect all controls beside the independent
Without tags option.

Capabilities: Ordered filters, Complete birthday, Tag bulk selection, Custom values, Not filled,
Compound matching.

### Employee model

[![Employee model](screenshots/feature-employees-model.png)](screenshots/feature-employees-model.png)

Configure the four saved Employee-card formats and inspect their real contextual previews on the
Display tab. The frame shows the thematic tabs, flat sections, per-format Reset actions and numeric
line-spacing inputs, the maintained 5 px default, wrapped Markdown, native assignment and Tag treatments, the selection
formatting menu, and no separate Display Save action. The following Value and Template frames
retain coverage of the Model tab.

Capabilities: Display formats, Line wrapping and spacing, Markdown tools, Native Tags and
assignments, Contextual previews, Live apply, Per-format reset.

### Custom Value field

[![Custom Value field](screenshots/feature-employees-model-value.png)](screenshots/feature-employees-model-value.png)

Configure a named typed Employee value, required behavior, and stable options for forms, filters,
and authorized output.

Capabilities: Value field, Data type, Required value, Stable options.

### Custom Template field

[![Custom Template field](screenshots/feature-employees-model-template.png)](screenshots/feature-employees-model-template.png)

Compose a derived Employee value from token suggestions and choose local MD5 or SHA-256 hashing.

Capabilities: Template field, Token composition, Dependency validation, Hashing.

### Custom Employee filter

[![Custom Employee filter](screenshots/feature-employees-custom-filter.png)](screenshots/feature-employees-custom-filter.png)

Filter the Employee catalog by computed or stored custom values, including an explicit Not filled
choice.

Capabilities: Custom fields, Virtualized values, Not filled, Compound filtering.

### Tag catalog

[![Tag catalog](screenshots/feature-employees-tag-catalog.png)](screenshots/feature-employees-tag-catalog.png)

Search centralized Tags in padding-free inert rows and inspect named or arbitrary global filled
colors, Employee usage, positive With date counts, a leading reorder handle, and Eye, Color, Edit,
and Delete actions. Plain click selects one Tag; Ctrl/Command-click builds a visibly outlined
selection that can be dragged as one ordered block.

Capabilities: Tag catalog, Multi-selection, Bulk reorder, Search, Global colors, Usage counts.

### Tag catalog editor

[![Tag catalog editor](screenshots/feature-employees-tag-editor.png)](screenshots/feature-employees-tag-editor.png)

Rename a Tag in its dedicated focused modal without mixing identity and color changes.

Capabilities: Dedicated modal, Rename, Validation, Explicit save.

### Quick Tag color

[![Quick Tag color](screenshots/feature-employees-tag-color.png)](screenshots/feature-employees-tag-color.png)

Open Color directly from a flat catalog row, use the full palette or an exact HTML Keyword, HEX,
RGB, or RGBA value, reuse an alpha-aware color configured in any View, choose opacity independently,
choose a compact named chip, or reset the color. Used colors render as compact checkerboard-backed
swatches. Nested Select content remains above the Popover; Apply commits the complete draft once
while Cancel and dismissal discard it.

Capabilities: Quick color, Used colors, Exact formats, Opacity, Full palette, Compact presets,
Atomic apply.

### Employees with a Tag

[![Employees with a Tag](screenshots/feature-employees-tag-members.png)](screenshots/feature-employees-tag-members.png)

Open Eye to inspect every current Employee carrying the stable Tag ID in a virtualized full-card
list with the ordinary Tag, Edit, and Delete actions.

Capabilities: Tag membership, Virtualized list, Employee cards, Employee actions.

### Employee profile and assignments

[![Employee profile and assignments](screenshots/feature-employees-form.png)](screenshots/feature-employees-form.png)

Edit identity, contact, segmented gender, a compound Day/Month/Year birthday with an unknown-year
choice, embedded avatar, draft tags, Team membership, boss state, and positions.

Capabilities: Identity and contact, Complete birthday, Unknown year, Embedded avatar, Tags, Team assignments.

### Tag date calendar

[![Tag date calendar](screenshots/feature-employees-tag-date.png)](screenshots/feature-employees-tag-date.png)

Apply or clear one exact date for an Employee tag through the localized calendar popover.

Capabilities: Quick tags, Dated tags, Calendar picker, Clear date.

### Employee Team assignments

[![Employee Team assignments](screenshots/feature-employees-form-assignments.png)](screenshots/feature-employees-form-assignments.png)

Inspect the lower Employee form with Team membership, boss state, and per-Team positions.

Capabilities: Team membership, Boss state, Per-Team positions, Multiple assignments.

### Local avatar crop

[![Local avatar crop](screenshots/feature-employees-avatar-crop.png)](screenshots/feature-employees-avatar-crop.png)

Crop and zoom a local PNG, JPEG, WebP, or pasted image before embedding a 512 by 512 local result.
WebP is preferred and the browser's PNG encoder is the compatibility fallback.

Capabilities: Local file, Clipboard image, Crop and zoom, WebP with PNG fallback.

## Access and recovery

### Resource access policies

[![Resource access policies](screenshots/feature-access-policies.png)](screenshots/feature-access-policies.png)

Choose a category and search its resources. Compare read and write access by role, relationship
and account, then save or cancel the selected policy.

Capabilities: Read ACL, Write ACL, Inherited boundaries, Restrictive Tags.

### Encrypted Backup and Restore

[![Encrypted Backup and Restore](screenshots/feature-administration-backup.png)](screenshots/feature-administration-backup.png)

Create and restore complete encrypted backups after re-entering the administrator password.

Capabilities: AES-256-GCM, Argon2id, Reauthentication, Atomic Restore.

## Editor

### Visual organization Editor

[![Visual organization Editor](screenshots/demo-editor.png)](screenshots/demo-editor.png)

Arrange opaque Unit cards and representative rich Text, flat bordered Sticker, embedded Image, and curved Arrow tools
on the adaptive snap grid, including bounded edge-pan, hierarchy lines, zoom, history, anchors, and
the bottom-centered canvas toolbar, including a synthetic tagged Staffing Slot whose complete
dashed outline and translucent Rose surface distinguish planned capacity above Employee rows in the Unit and Editor PNG. The
mixed roster demonstrates the shared four-pixel interval between adjacent surfaces without an extra
row interval above the first or below the last card. Unit headers show separate Employee and Slot
totals for direct and descendant scopes; their last visible summary line leaves the same compact
eight-pixel interval before a Slot or Employee row.
View management stays top-left, canvas commands and Image export
stay top-right, and history joins zoom at bottom-left. The selected annotation demonstrates the
five local fonts, partial Text/Sticker typography, line fill, bounded two-axis Text auto-fit, the Bold
toggle, and a thin Miro-like frame with four corner markers, two-axis Text resize, outside-corner rotation, and
element-specific context actions without layer-plane commands.

Capabilities: Canvas layout, Text, Sticker, Image, Arrow, Contextual anchors, Adaptive snap grid,
Hierarchy, Zoom-independent transforms and context actions.

### View settings

[![View settings](screenshots/feature-editor-view-settings.png)](screenshots/feature-editor-view-settings.png)

Use the gear beside the View selector for **Group by tag**, **Show Tag cloud**, and the two
distribution colors. **Exclude employees by tag** filters team rosters and headcounts in the View and PNG.
Changes apply immediately to the entire View and support Undo/Redo. PNG follows
the same grouping, footer visibility, and persistent distribution row tones through its light export
palette.

Capabilities: View settings, Grouping, Tag cloud, Employee exclusions by Tag, Distribution colors, Undo and Redo.

### Unit Markdown note preview

[![Unit Markdown note preview](screenshots/feature-editor-unit-note-preview.png)](screenshots/feature-editor-unit-note-preview.png)

Review a View-local Unit note rendered from safe bundled GitHub Flavored Markdown. Preview always
opens first and reflects the current draft before it is saved.

Capabilities: Markdown preview, Tables and lists, Draft preview, View-local content.

### Unit Markdown note editor

[![Unit Markdown note editor](screenshots/feature-editor-unit-note-editor.png)](screenshots/feature-editor-unit-note-editor.png)

Write a bounded Unit note in an isolated draft, then commit it as one undoable Editor action.

Capabilities: Markdown draft, 64 KiB limit, Explicit save, Undo and redo.

### Editor View selector

[![Editor View selector](screenshots/feature-editor-view-selector.png)](screenshots/feature-editor-view-selector.png)

Switch between the protected system Units structure and independent planning Views after a copied
Unit group has been pasted across View boundaries with regenerated identity.

Capabilities: System View, Custom Views, Cross-View clipboard, Target-only history.

### Create or copy a View

[![Create or copy a View](screenshots/feature-editor-view-create-copy.png)](screenshots/feature-editor-view-create-copy.png)

Create a blank planning canvas or copy any existing View with remapped Unit identity and isolated
history.

Capabilities: Blank View, Copy View, Source selection, Unique names.

### Isolated organization scenario

[![Isolated organization scenario](screenshots/feature-editor-view-isolated.png)](screenshots/feature-editor-view-isolated.png)

Edit the Unit hierarchy, assignments, rules, and geometry inside a custom View without changing the
system Units structure.

Capabilities: Isolated Units, Global Employees, Independent layout, View-local history.

### Rename and delete a View

[![Rename and delete a View](screenshots/feature-editor-view-manage.png)](screenshots/feature-editor-view-manage.png)

Rename or deliberately delete a custom View while the protected system Units View remains immutable.

Capabilities: Rename, Delete confirmation, Protected system View, Localized validation.

### Editor search

[![Editor search](screenshots/feature-editor-search.png)](screenshots/feature-editor-search.png)

Reveal the left-expanding search field, locate Units and Employees without leaving the canvas, and
clear the query when Search closes.

Capabilities: Unit search, Employee search, Canvas navigation.

### Unit context commands

[![Unit context commands](screenshots/feature-editor-unit-commands.png)](screenshots/feature-editor-unit-commands.png)

Open Unit commands for editing, adding hierarchy, collapse and expand, copy, and local export.

Capabilities: Context menu, Add child Unit, Edit, Collapse and expand, Copy, Export.

### Bulk Employee commands

[![Bulk Employee commands](screenshots/feature-editor-bulk-employees.png)](screenshots/feature-editor-bulk-employees.png)

Select multiple Employee rows and apply shared boss, tag, edit, copy, or delete actions.

Capabilities: Multi-selection, Boss assignment, Bulk tags, Edit, Copy, Delete.

### Employee distribution status

[![Employee distribution status](screenshots/feature-editor-distribution-status.png)](screenshots/feature-editor-distribution-status.png)

Inspect direct members of one Unit with green distributed and amber source-only tonal states.

Capabilities: View-local mode, Direct membership, Manual and Live Units, Accessible status.

### Bulk distribution mode

[![Bulk distribution mode](screenshots/feature-editor-distribution-bulk.png)](screenshots/feature-editor-distribution-bulk.png)

Choose between selected Units and their complete descendant branches through one accessible
mixed-state submenu.

Capabilities: Multi-selection, Descendant scope, Mixed state, Keyboard submenu, Single UI update,
View-local persistence.

### Employee placement map

[![Employee placement map](screenshots/feature-editor-placement-map.png)](screenshots/feature-editor-placement-map.png)

Inspect one Employee's direct Unit memberships on a read-only relationship canvas and navigate to
an exact occurrence.

Capabilities: Direct memberships, Manual and Live Units, Pan and zoom, Exact navigation.

### Employee placement connections

[![Employee placement connections](screenshots/feature-editor-distribution-connections.png)](screenshots/feature-editor-distribution-connections.png)

Select one Employee occurrence to trace every other direct placement, including a collapsed-Unit
endpoint.

Capabilities: Single selection, Exact row anchors, Collapsed fallback, Pointer-inert overlay.

### Editor image export

[![Editor image export](screenshots/feature-editor-image-export.png)](screenshots/feature-editor-image-export.png)

Preview and inspect a full-View local PNG with Fit, zoom, and pan. Unit cards, hierarchy, Text,
Sticker, embedded Image, curved Arrow, Tags, boss marker, and assigned/source-only row tones follow
the durable canvas presentation without printing transient editing chrome. The dialog retains
token-aware Employee format and icon-labelled Copy and Save actions while requesting 3× output and
applying density safety limits silently. A Super Administrator can open the searchable **Export
as** selector and render the same View through an active account's exact authorized projection.
The shared **Tags in image** selector shows colored authorized Tags, complete-catalog bulk actions,
and a selected count; **Hide Staffing Slots** removes Slot content and recalculates the image.

Capabilities: Full-View PNG, Access-subject selector, Tag visibility, Staffing Slot visibility,
Canvas elements, Distribution tones, Hierarchy, Zoom and pan, Fixed 3×, Local Copy and Save.

### Editor text template export

[![Editor text template export](screenshots/feature-editor-template-export.png)](screenshots/feature-editor-template-export.png)

Build a text representation from Employee and Unit tokens, remove whitespace-only lines, keep only
the first exact occurrence of repeated lines, and align live preview and counts with the processed
output.

Capabilities: Text template, Field tokens, Unique lines, Empty-line removal, Filtered counts, Scope,
Live preview.

### Editor structured JSON export

[![Editor structured JSON export](screenshots/feature-editor-json-export.png)](screenshots/feature-editor-json-export.png)

Export the selected Unit or subtree through the shared sortable JSON field list with scalar, Unit,
and Tag rows in the exact output order.

Capabilities: JSON, Drag-and-drop order, Scoped Employees, Scoped assignments, Units and Tags.

### Editor image detail settings

[![Editor image detail settings](screenshots/feature-editor-image-settings.png)](screenshots/feature-editor-image-settings.png)

Navigate the complete View preview first, then choose a transparent, gradient, preset, used, or
custom solid background with opacity and configure spacing plus `@`-assisted conditional Employee
card content in the full-width settings block below it.
Employee rows use the saved Editor-export line spacing and output requests 3× automatically.

Capabilities: Fixed 3× and silent clamping, Fit/manual preview, Shared color picker, Gradients and
transparency, Spacing, Employee line spacing, Employee card content.

## Calendar

### Employee Calendar

[![Employee Calendar](screenshots/demo-calendar.png)](screenshots/demo-calendar.png)

Navigate locale-correct weeks with soft rose weekend tones, birthdays, compact dated-tag counts,
conditional Today navigation, non-interactive empty dates, and a strong current-day state.

Capabilities: Localized weekdays, Weekends, Birthdays, Tag indicators, Today state.

### Calendar day details

[![Calendar day details](screenshots/feature-calendar-day-details.png)](screenshots/feature-calendar-day-details.png)

Open a date to inspect Birthdays first and then one interactive heading plus complete Employee-card
list for every dated Tag, all within one virtualized vertical scroll.

Capabilities: Interactive dates, Conditional content, Dated-event cards, Tag history, Employee actions.

### Dated-tag event history

[![Dated-tag event history](screenshots/feature-calendar-tag-events.png)](screenshots/feature-calendar-tag-events.png)

Open a Tag from the horizontal header rail to inspect current and future events without a redundant heading,
plus conditional past events as complete Employee cards with right-aligned actions.

Capabilities: Tag rail, Conditional history, Complete Employee cards, Employee actions, Virtualized dialog.

## Download

### Template Data Download

[![Template Data Download](screenshots/demo-download.png)](screenshots/demo-download.png)

Configure a separator-based template that evaluates every assignment, field tokens, exact unique
line filtering, whitespace-only line removal, live preview, copy, and local download.

Capabilities: Template format, All assignments, Field tokens, Unique lines, Empty-line removal,
Filtered counts, Preview, Copy and download.

### Template token suggestions

[![Template token suggestions](screenshots/feature-download-template-tokens.png)](screenshots/feature-download-template-tokens.png)

Use the help affordance and placeholder to discover that typing `@` in the shared Format field
filters localized token suggestions and inserts the stable brace syntax at the caret.

Capabilities: Discoverable shortcut, Caret menu, Localized descriptions, Keyboard selection, Brace syntax.

### Download source selection

[![Download source selection](screenshots/feature-download-source-selection.png)](screenshots/feature-download-source-selection.png)

Choose a system or custom View, select its assigned Employees from Units or the catalog, inspect the
resulting set, then continue from the shared header.

Capabilities: View source, Team sources, Employee sources, Selected set, Search and filters, Exclusions.

### JSON Unit and Tag exclusions

[![JSON Unit and Tag exclusions](screenshots/feature-download-json-exclusions.png)](screenshots/feature-download-json-exclusions.png)

Enable ordinary Unit and Tag rows in the sortable field list, rename and reorder their nested
fields, and exclude exact Units or normalized Tag labels through searchable virtualized menus.

Capabilities: Inline collections, Nested field order, Field naming, Unit exclusions, Tag exclusions.

### JSON Download settings

[![JSON Download settings](screenshots/feature-download-json-settings.png)](screenshots/feature-download-json-settings.png)

Order scalar Employee fields and optional Unit and Tag rows in one list, then configure their JSON
names and nested field order.

Capabilities: JSON, Unified field list, Drag-and-drop order, Nested Unit fields, Nested Tag fields.

### JSON Download preview

[![JSON Download preview](screenshots/feature-download-json-preview.png)](screenshots/feature-download-json-preview.png)

Inspect the lower field list and formatted JSON structure before copying or downloading the local file.

Capabilities: Remaining fields, Formatted JSON, Copy, Local download.

## Review checklist

- Review light and dark themes, all six locale dialogs, Arabic RTL, compact and expanded sidebar
  geometry, and every product module.
- Confirm startup uses one centered icon-only loader with no visible technical status copy.
- Confirm dialogs, popovers, filters, error states, Editor exports, Calendar events, and Download previews are fully visible.
- Confirm Tag rows are padding-free and have no row-level hover effect while exposing Eye, Color,
  Edit, and Delete in order. Rename uses a dedicated modal; quick Color shows its palette, exact
  typed format Select above the Popover, synchronized opacity controls, all organization-wide Used
  colors, wrapping named chips, Apply and Cancel, and no marker dots or clipping. Verify no
  organization write occurs before Apply and that real alpha plus opaque readable foregrounds match
  PNG; Eye uses full live Employee cards.
- Confirm thematic icons precede text in buttons and tabs while disclosure, sorting, removal,
  status, and count affordances retain their semantic trailing positions.
- Confirm Units always exposes hierarchy-name search for a nonempty structure, its path/search aligns to roster avatars, direct and
  descendant Employees form one contiguous list, and its count sits below search without roster-section headings.
- Confirm Calendar day details are one scroll with Birthdays first and each dated Tag as an
  interactive heading followed by complete Employee cards with Tag, Edit, and Delete actions.
- Confirm empty Calendar dates do not expose a pointer, hover treatment, or day-details dialog.
- Confirm Calendar tag history omits the Current and upcoming heading and exposes complete Employee
  cards while retaining the conditional Past section.
- Confirm an unselected Editor Unit keeps its resting background and opacity during passive hover in
  both themes.
- Confirm the Editor system View is the same Unit document used by Units; custom Views isolate Units,
  assignments, rules, geometry, history, selection, and viewport while global Employee and Tag edits
  remain visible everywhere. Copy in one View and Paste in another regenerates Unit IDs and leaves
  Undo isolated to the target; state replacement clears the transient shared clipboard. System View
  lifecycle actions stay disabled, and View controls show no hover or native tooltip.
- Confirm Editor PNG previews preserve the live Unit header rhythm, centered avatars, aligned rich
  content, complete content-sized Tag fragments without ellipsis or trailing fill, boss marker, variable row
  heights, exactly four logical pixels between adjacent Employee/Staffing Slot surfaces with no
  outer row gap, one eight-pixel interval from the bottom-aligned final summary line to the first row,
  content-sized direct-Employee Tag footer chips with equal insets, persistent distribution
  row tones, Rose-filled dashed Staffing Slots with complete Tags above every Employee, nonzero-only
  direct/descendant Employee and Slot summaries, and connection endpoints without card overlap, membership-type labels,
  placement overlays, or transient editing chrome.
- Confirm an expanded Unit without direct rows contains its complete Edit Unit action or Live
  no-match message inside the 128 px card at 100% and enlarged zoom, an empty collapsed Unit remains header-only, and both
  PNG scopes reuse the corrected outer bounds without painting either transient empty-state control.
- Confirm Unit, Employee, connection, and marquee drags keep moving through smooth bounded edge-pan,
  retain document-anchored previews, and commit no more than one viewport and one structural update.
  A real blank-canvas pan preserves Employee selection and placement paths; a short blank click
  clears them.
- Confirm deleting nested and overlapping Unit selections produces no diagnostics after reload and
  leaves no stale Editor, Units, filter, expansion, or active Download references.
- Confirm distribution mode can be enabled for selected Units alone or their deduplicated complete
  descendant branches through checked, unchecked, and mixed submenu states, uses green and amber tonal rows for
  direct manual or resolved Live membership, preserves status fill through selection, keeps Employee
  names in the normal theme text color for both statuses, and draws
  paths only for one selected Employee occurrence. Collapsed targets use an endpoint marker,
  multi-selection hides paths, Editor PNG keeps persistent row tones without the overlay, and JSON,
  Template, and Employee output remains distribution-neutral. Confirm ordinary sources exclude
  distribution-enabled references from their placement actions
  and maps, while reference sources retain every direct placement; open maps react to membership
  and mode changes. Confirm map viewport controls remain transient, and Unit
  actions navigate to an expanded, centered, selected occurrence.
- Confirm every Employee Tag filter preserves catalog order and searches normalized labels. Select all and Deselect
  all affect only visible search results while hidden selections and Without tags remain unchanged.
  Tag catalog counts stay inline immediately after the Tag at desktop and narrow widths; zero With
  date counts are hidden. Check full-row pointer previews, animated insertion, edge scrolling, touch, reduced motion,
  filtered insertion, keyboard moves, and cancellation including peer catalog replacement.
  Preview must write nothing and successful release must commit exactly once.
- Confirm each layout direction button explicitly selects its direction, repeated activation
  arranges the applicable selection or hierarchy again, and Undo/Redo restores both direction and
  geometry. Verify every hierarchy total includes
  unique direct and descendant Employees, including repeated ancestor memberships and bosses.
- Confirm View settings is available beside the selector for system, custom, and empty Views. Its
  Unit display switches control all manual/Live Units and PNG, default on, and support Undo/Redo.
  Distribution colors adapt rows, paths, and endpoint markers in both themes. Every Tag,
  distribution, Text, Sticker, and Arrow shared picker preserves opacity between
  color choices, exposes every distinct global and inactive-View Used color, stays scrollable,
  restores focus, applies once, and cancels cleanly. The Arrow tool uses one Bezier curve with a
  filled triangular end marker and Image uses the rounded photo glyph. Unit cards retain only the
  note action in their upper corner. Copying a View retains settings; Unit Paste uses target settings.
- Confirm Editor Export exposes Image, JSON, and Template, and that Data Download exposes only JSON
  and Template. Russian uses its localized Template label consistently, JSON groups support naming
  and searchable exclusions, and previews remain bounded. Both Template formats use one Format field
  whose help icon and placeholder disclose the `@` menu that inserts the existing `{token}` syntax;
  help must also explain `?` conditionals. Full-View Image uses the same input and the same
  clipboard/download action icons as scoped Image export. Both Image dialogs omit density, title,
  and output-font controls, use the shared color picker for solid backgrounds, and request 3× output.
- Confirm a plain canvas-element click selects only that element, Ctrl/Cmd creates an explicit
  group, choosing a creation tool clears prior selection, and element right-click exposes only
  global Back/Front, Duplicate, and Delete actions. Verify four visible corner markers, transparent
  side resize targets, four outside-corner rotation targets, stable screen sizing across zoom, whole
  Width/Height values, bounded word-aware Text fitting, shared Text/Sticker range formatting, a
  stable live center for free and attached single-element rotation,
  hidden resting connectors, one outlined hovered owner with its complete anchor set during Arrow
  creation or attachment, exact-anchor starts and nearest-target emphasis, Shift-only Image aspect
  resize, flat rich Sticker parity, bundled font application, stable nine-way draft alignment,
  icon-toggle Arrow markers, normalized curve preservation, Image selection without properties, two-step
  text Escape behavior, canvas scroll isolation, resting selection clearing, global Front/Back, and
  one compact non-overlapping property row.
- Confirm one keyboard paste gesture creates one structure when both key and paste events fire,
  the no-event fallback runs once, a late event cannot duplicate that fallback, consecutive
  gestures remain independent, a matching opaque copy marker wins over an older image
  representation, and a later external image or foreign text cannot paste stale structure.
- Check that the Employees header includes Import JSON only for a Super Administrator.
  Inspect the built-in and custom field lists, sample values, computed labels, AND/OR groups,
  match explanations, skipped rows, old and new values, selection totals and the confirmation
  button on desktop and narrow screens using synthetic records.
- Confirm Employee model exposes accessible switches for Required, Multiple selection, and custom
  options; Required rows have no field background, border, radius, or padding. Employee editing can
  commit a shared custom option and a dated Composite record. Confirm the Display tab previews and
  applies each valid format or numeric gap immediately, shows Reset beside every format with no
  Display Save button, uses the selected gap only between complete format blocks and ordinary text
  wraps without outer spacing, preserves 6 px packing inside wrapped Tags and positions, shows thematic tab icons and flat sections, formats a selected
  range by keyboard-accessible Markdown actions, validates link protocols, coexists with `@`
  suggestions, and retains accepted changes after dismissal. Confirm all lines share normal base typography,
  Reset uses normal weight, username and email suffixes remain fully visible,
  colored dated Tags and compound `Position · Unit` pills survive Markdown, plain email stays
  unlinked until explicitly marked up, all ordinary tokens stay unlinked, only the Unit segment of
  `{positions}` links in Employees and Units, fallback cards use Employees with inert Unit segments, Editor links remain inert,
  Editor and both PNG dialogs use their assigned formats, all six visual inputs share `@`, Enter,
  and Markdown selection tools without `{field}` button catalogs, and wrapped Tag and assignment
  fragments share the universal 11/16/8/2/6 metrics, 6 px internal collection gaps, exact date/count
  trailing inset, and DOM/PNG block order, geometry, typography, and color. Image-dialog
  edits remain local.
- Confirm both Editor PNG previews start at Fit, zoom around the pointer, pan without losing the
  image, expose 100% and Fit, retain a manual focal point after regeneration, and omit dimensions,
  effective density, and clamping copy while Copy/Save remain unchanged.
- Confirm both Template surfaces always process every retained assignment and retain the direct
  unassigned fallback. Their transient checkboxes remove whitespace-only lines and keep the first
  exact unique line in that order; bounded preview, Copy/Save or Copy/Download, and preview totals
  all describe the same processed text while JSON remains unchanged.
- Confirm Setup/Login, forced password change, account menu, Super-Administrator-only navigation,
  Users, Roles, Access, Audit, and encrypted Backup/Restore are accessible and localized. Direct
  protected API calls must still reject a role whose matching UI action is hidden.
- Confirm filtered accounts never render or receive hidden fields, Tags, Employees, Units, Slots,
  Views, counts, Download values, Calendar values, accessible labels, or PNG content.
- Confirm both PNG dialogs show **Export as** only to Super Administrator, reset it to **My
  access** on reopen, and use one selected account source for preview, Copy, and Save. Verify hidden
  fields, Tags, Employees, Units, Slots, and attached Canvas elements are absent; inaccessible roots
  disable image actions; switching subjects never changes the signed-in session or other screens.
- Confirm both PNG dialogs share persistent Tag exclusions and Hide Staffing Slots, bulk Tag actions
  apply to the full authorized catalog regardless of search, and filtering recalculates semantic
  Tags, Slot counters, dependent attachments, Unit bounds, and final image bounds before Preview,
  Copy, and Save.
- Confirm avatar crop remains interactive, contains the source, and exposes no encoding error; the
  browser suite separately verifies the visually identical PNG fallback when WebP is unavailable.
- Confirm the production server exposes the expected role-specific sidebar actions and
  compact/expanded geometry.
- Require a clean browser diagnostic report for every scenario; investigate new warnings instead
  of broadening an allowlist.
- Reject real data, local filesystem paths, browser notifications, external images, nondeterministic timestamps, clipping, or unintended overlays.
- Regenerate immediately; all 56 PNGs must retain identical hashes. Material differences require
  review and a deliberate update.

### Integration settings

Check the Integrations tab after Registration in Administration, including horizontal
scrolling on small viewports. Verify source creation, a masked password replacement,
the activity log and the explicit removal confirmation with synthetic data only.
