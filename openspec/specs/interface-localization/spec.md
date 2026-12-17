# interface-localization Specification

## Purpose
Define complete six-language runtime localization, bounded bootstrap metadata, in-place locale
switching, and Arabic right-to-left behavior.
## Requirements
### Requirement: The interface supports all six official UN languages
The application SHALL provide complete English, Simplified Chinese, Russian, Spanish, French, and
Modern Standard Arabic translations for every runtime label, status, empty state, dialog,
validation and persistence error, accessibility name, tooltip, plural, number, date, destructive
warning, and Calendar surface while leaving user-authored content unchanged. Product copy SHALL use
neutral Import, Export, and state language and SHALL NOT expose project, workspace, working-area,
Save, Autosave, or agent-access terminology. Russian UI copy SHALL present Unit as Team with
grammatical declension and Live Unit as Dynamic Team while machine contracts and supported public
format tokens remain English.

#### Scenario: Render each supported locale
- **WHEN** the active locale is `en`, `zh`, `ru`, `es`, `fr`, or `ar`
- **THEN** every owned visible and accessibility surface uses that catalog except user-authored data
  and explicitly allowed machine tokens

#### Scenario: Render Arabic
- **WHEN** Arabic is active
- **THEN** document language and direction are `ar` and `rtl`, shell and task UI mirror, and Editor
  world coordinates remain stable

#### Scenario: Namespace-safe catalog initialization
- **WHEN** sentence-style typed UI IDs contain period characters
- **THEN** provider initialization and runtime lookup succeed in every locale without a console error

### Requirement: Users can switch locale without routing
The application SHALL provide a language sidebar action immediately after theme that opens a
compact modal with all six choices. Each row SHALL show a localized language name and its autonym
with native-radio semantics and a selected indicator. Selection SHALL immediately update metadata
and direction, persist in the authenticated account UI state, notify the account's other open
clients through authorized UI events, and close the modal without route navigation or reload.

#### Scenario: Open language settings
- **WHEN** a user activates Language in compact or expanded sidebar mode
- **THEN** focus moves into a localized modal containing all six language choices

#### Scenario: Runtime switch
- **WHEN** a user chooses another language
- **THEN** open copy, accessibility names, document metadata, direction, state, and preference update
  in place, the modal closes, focus returns safely, and other open clients converge through the
  account-scoped event stream

### Requirement: Localization completeness is automatically enforced
Catalog validation SHALL require identical non-empty keys and placeholder sets across all six
catalogs. Static checks SHALL reject uncatalogued user-facing literals and fallback-to-key values in
non-English catalogs except an explicit allowlist for product names, machine tokens, filenames, and
user-authored data. Runtime error codes SHALL map to catalog entries and raw messages MUST NOT render.

#### Scenario: Catalog mismatch
- **WHEN** any locale omits a key, placeholder, or non-empty translation
- **THEN** repository validation fails before build publication

#### Scenario: Runtime localization audit
- **WHEN** browser tests select each locale and open representative menus, dialogs, empty states,
  errors, and accessibility surfaces
- **THEN** no untranslated key, raw internal error, or unexpected fallback product copy is visible

### Requirement: Structured export is completely localized
All six bundled locales SHALL provide matching non-empty messages for JSON and Template tabs, Unit and
Tag collection controls, the unified sortable field list, drag handles, nested field names,
exclusions, bounded-preview metadata, build progress, validation, clipboard feedback, direct State
Export errors, Editor scope icons, image alignment accessibility names, and conditional Employee
format controls. Russian SHALL consistently use its localized Template label and Manager literal
in newly created default formats; English SHALL consistently label them `Template` and `Manager`.

Editor export SHALL omit redundant Preview labels and the removed expanded-image Open action while
retaining localized accessible names for controls that render only an icon.

#### Scenario: Russian structured output
- **WHEN** Russian is active and a user opens Data Download or Editor export
- **THEN** both format selectors, field-order controls, scope and alignment controls, and image boss default use localized Russian copy without obsolete Preview or Open product labels

#### Scenario: English structured output
- **WHEN** English is active and a user opens Data Download or Editor export
- **THEN** both format selectors use `Template`, the image boss default uses `Manager`, and every remaining owned export control is English

#### Scenario: Accessible sortable and icon-only controls
- **WHEN** assistive technology reads a drag handle, scope action, or title-alignment action
- **THEN** its localized name describes the field move, scope, or alignment without relying on the visible icon

### Requirement: Birthday entry and validation are completely localized
All six bundled locales SHALL provide matching non-empty copy for Day, Month, Year, Unknown year,
incomplete birthday, invalid complete date, and required `DD.MM.YYYY` format feedback. Calendar
month names and accessibility names SHALL continue to use the active locale.

#### Scenario: Localized birthday form
- **WHEN** a user opens Employee create or edit in English or Russian
- **THEN** all three birthday controls, the unknown-year option, validation, and accessibility copy use the active locale without raw internal text

### Requirement: Refined core workflows are completely localized
All six bundled locales SHALL provide matching non-empty visible and accessibility copy for Setup,
Login, password change, Administration, Backup/Restore, Data Download and Template tokens, Format
guidance, Calendar groups, Gender, Birthday, Tag selection, Employee fields, and Unit validation.
Stable server error codes MUST resolve through the catalog; raw filesystem, SQL, parser, permission,
or credential values MUST NOT be rendered.

#### Scenario: Recover in Russian
- **WHEN** the Russian runtime opens Backup/Restore and a stable recovery error occurs
- **THEN** every warning, action, accessible name, and failure message is Russian without exposing an internal error

#### Scenario: Use current workflows in English
- **WHEN** the English runtime opens token suggestions, Format guidance, Calendar, Employee form, and Administration
- **THEN** all owned labels, descriptions, options, errors, and accessibility names are English

#### Scenario: Preserve machine and user values
- **WHEN** any locale displays a token, filename, Tag, Unit, or Employee value
- **THEN** the machine token and user-authored value remain verbatim while surrounding product copy is localized

### Requirement: Employee schema and Tag management are completely localized
All six bundled locales SHALL translate model dialogs, Employee and Unit-context field-group
headings, display-only token help, line-spacing number controls, per-format Reset actions, field
kinds, value types, hashing, requiredness, option lifecycle, the Tag edit dialog, full-spectrum
palette label, exact color input types and validation, custom-color value, named Tag colors, counts,
duplicate review columns, validation, accessible names, and custom filter controls without raw keys
or fallback English in another locale. Standard HTML color keywords, canonical color values,
template tokens, and numeric pixel values SHALL remain technical input.

The obsolete image-export boss-label field and its validation copy MUST be absent from every
catalog. New blank State MUST embed each creation locale's existing Manager translation in the
default `isBoss` ternary without later locale-driven rewriting.

#### Scenario: Audit localized Tag color controls
- **WHEN** localization validation opens Tag editing and its color dropdown in each supported locale
- **THEN** the edit dialog, full palette, exact input types, validation, custom color value, No color, named presets, and accessibility names use that locale except technical color values

#### Scenario: Audit Employee display controls
- **WHEN** localization validation opens Employee Model and Display in each supported locale
- **THEN** both field groups, display-only marker, every line-gap number input, and every Reset action use that catalog while technical tokens and pixel numbers remain unchanged

#### Scenario: Create localized boss defaults
- **WHEN** blank State is created in each supported locale
- **THEN** its Editor-export ternary contains that catalog's Manager translation and no boss-label control appears in either image dialog

#### Scenario: Audit Russian management surfaces
- **WHEN** localization validation opens Employee model, Tags, Tag editing, Employee form, Import review, filters, output settings, and Calendar
- **THEN** every owned visible and accessible string uses the Russian catalog except allowed data and technical names

### Requirement: Calendar navigation and weekdays are localized
Calendar SHALL format weekday headings, Today, month navigation, Tag assignment counts, and dialog
dates through the active locale while retaining locale-specific week order. Russian navigation
SHALL use the reviewed backward/forward labels, and a Russian day-dialog title MUST NOT append the
abbreviated year suffix.

#### Scenario: Switch Calendar locale
- **WHEN** Calendar changes among supported locales
- **THEN** weekday order, labels, controls, counts, dialogs, direction, and names update in place

#### Scenario: Open a Russian date
- **WHEN** a Russian user opens a Calendar day dialog
- **THEN** the localized date contains the bare year without an abbreviated year suffix

### Requirement: Language choices include bundled representative flags
The Language modal SHALL place a bundled representative flag at the logical start of each English,
Simplified Chinese, Russian, Spanish, French, and Arabic radio row. Flags SHALL be decorative local
SVGs for GB, CN, RU, ES, FR, and SA; language names and autonyms SHALL remain the accessible source
of meaning and SHALL mirror correctly in Arabic RTL without network access.

#### Scenario: Open the Language modal
- **WHEN** the modal renders in an LTR locale
- **THEN** each language row has its flag left of the localized name and autonym

#### Scenario: Render Arabic direction
- **WHEN** the modal renders in Arabic RTL
- **THEN** each flag occupies the mirrored logical start while the radio label remains correctly announced

### Requirement: View management is localized in every supported language
The interface SHALL provide complete catalog entries for system View naming, View selection,
Blank/Copy creation, source selection, rename, deletion, validation, confirmation, Tag footer
accessibility, and Download source feedback in `en`, `zh`, `ru`, `es`, `fr`, and `ar`. The system
View SHALL display the locale's existing Units destination name, including its localized Russian
equivalent.

#### Scenario: Manage Views in six locales
- **WHEN** localization validation opens every View control and dialog in each supported locale
- **THEN** visible copy, tooltips, errors, and accessibility names contain no missing key or fallback text

#### Scenario: Use Views in Arabic
- **WHEN** the Arabic interface selects, creates, or deletes a View
- **THEN** controls follow RTL logical placement while the Editor coordinate layer remains LTR

### Requirement: Unit note surfaces are localized in every supported locale
Unit note surfaces SHALL provide complete English, Simplified Chinese, Russian, Spanish, French,
and Modern Standard Arabic entries for the action, dialog, tabs, empty state, validation, discard
confirmation, controls, and accessibility labels. Arabic SHALL preserve the LTR Editor world coordinates
while mirroring dialog layout and Markdown prose direction.

#### Scenario: Open a localized note
- **WHEN** the note dialog opens in any supported locale
- **THEN** every visible and accessible interface string comes from that locale without fallback keys

#### Scenario: Edit a note in Arabic
- **WHEN** the locale is Arabic
- **THEN** dialog controls and prose use RTL direction while Unit canvas geometry remains unchanged

### Requirement: Distribution mode is localized in every bundled locale
The distribution workflow MUST have complete catalog entries in every bundled locale. This includes
the context action, checked and mixed bulk states, source-only status, distributed status,
multi-Unit row action, placement-map controls, locate actions, other-Unit counts, and accessibility
labels in English, Simplified Chinese, Russian, Spanish, French, and Modern Standard Arabic.

#### Scenario: Use distribution mode in any locale
- **WHEN** the workflow, bulk action, or placement map opens in any supported locale
- **THEN** visible and accessible copy uses that catalog without fallback keys or unexpected English

#### Scenario: Use distribution mode in Arabic
- **WHEN** the active locale is Arabic
- **THEN** menus and modal controls follow RTL direction while map and Editor coordinates retain LTR geometry

### Requirement: Tag-filter bulk actions are localized
Tag search, search empty states, Select all, and Deselect all in Employee Tag filters SHALL have
complete visible and accessible copy in English, Simplified Chinese, Russian, Spanish, French, and
Modern Standard Arabic. RTL layout SHALL keep each thematic icon at the logical start of its label.

#### Scenario: Open Tag filters in any locale
- **WHEN** a user expands the Tag filter section in any supported locale
- **THEN** search and both bulk actions use that locale without fallback keys or unexpected English

#### Scenario: Open Tag filters in Arabic
- **WHEN** the Arabic interface renders Tag search and bulk actions
- **THEN** controls follow the mirrored logical direction without changing geometry

### Requirement: Canvas tools and View Image export are completely localized
The product SHALL provide complete non-empty entries with identical placeholders in all six locale
catalogs for every visible or accessible canvas-tool name, property, alignment, layer, marker,
status, validation error, image-limit message, dimension label, density label, clamp warning, and
Copy/Save action. Tool buttons, icon-only controls, anchors, transform handles, color controls, and
export actions SHALL expose localized accessible names and keyboard focus without placing translated
copy in source code.

#### Scenario: Use canvas tools in every locale
- **WHEN** each supported locale opens the tools surface, contextual properties, image error, and full-View export dialog
- **THEN** all visible and assistive copy is localized, non-empty, placeholder-compatible, and free of fallback keys

### Requirement: Advanced Employee fields are localized completely
All six bundled catalogs SHALL contain matching nonempty copy for multi-option settings, custom option creation, Composite schema editing, Composite Employee records, primary keys, validation, confirmation, Calendar labels, and accessible switch names. User-authored field, option, and record content SHALL remain verbatim.

#### Scenario: Edit advanced fields in every locale
- **WHEN** a user opens the Employee model and Employee dialog under any supported locale
- **THEN** every owned label, action, error, placeholder, and accessibility name is localized

### Requirement: Employee display settings are localized
The system SHALL provide Employee model tabs, four display-section labels, preview copy, line-gap
labels, per-format Reset actions, Markdown selection actions, link editor fields and actions,
validation feedback, and related accessible names in all six bundled locale catalogs with identical
placeholders and no obsolete keys.

#### Scenario: Open Display in every locale
- **WHEN** the user opens Employee model, selects Display, edits Markdown, changes a gap, or resets a format in any supported locale
- **THEN** every visible label, validation message, tooltip, and accessible name uses that locale catalog

### Requirement: Locale is available before and after authentication
Setup and Login SHALL use a valid browser preference or supported browser language and fall back to
English without persisting credentials or organization data in browser storage. After authentication,
the selected locale SHALL persist in per-account UI state and update the current session without a
route or reload.

#### Scenario: Open Login in Arabic
- **WHEN** an unauthenticated browser prefers Arabic
- **THEN** Login renders in Arabic RTL without reading organization data or writing an organization snapshot

#### Scenario: Restore an account locale
- **WHEN** an authenticated account has a saved supported locale
- **THEN** that locale overrides browser detection and renders its authorized application projection

### Requirement: Security and deployment workflows are completely localized
All six catalogs SHALL include complete Setup, Login, forced-password, account-menu, Users, Roles,
Access, Audit, Backup, Restore, permission, policy, session, PostgreSQL readiness, and validation copy.
Raw security, parser, filesystem, database, and crypto errors MUST NOT render.

#### Scenario: Exercise Administration in every locale
- **WHEN** browser coverage opens representative authentication and Administration workflows in each supported locale
- **THEN** every visible label, status, error, accessibility name, plural, date, and destructive warning is localized

### Requirement: Permission and scope labels are localized user language
Administration SHALL display every permission and valid scope through an exhaustive user-facing
label in all six bundled locales. Raw permission identifiers and scope enum values MUST remain
internal to commands and authorization and MUST NOT render in permission selectors or role grant
summaries.

#### Scenario: Edit a permission grant
- **WHEN** a Super Administrator opens an individual operation selector
- **THEN** every option uses an understandable localized label while its submitted value retains the exact security identifier

#### Scenario: Review a resource
- **WHEN** the administrator selects a resource
- **THEN** relationship names, account roles and individual access controls use the selected locale

#### Scenario: Review an operation
- **WHEN** a retained individual grant is shown
- **THEN** both permission and scope use localized labels and no raw identifier is visible

#### Scenario: Add a permission to the registry
- **WHEN** source code adds a new `Permission` or `PermissionScope`
- **THEN** type checking fails until the UI label registry and all locale catalogs cover it

### Requirement: Export-as controls and permission are localized
All six bundled locales SHALL provide user-facing labels for the reserved permission, export-subject
control, current-access option, search, loading, error, and unavailable states. Raw permission IDs
MUST NOT appear in Administration or image-export UI.

#### Scenario: Open image export in any locale
- **WHEN** a Super Administrator opens either PNG dialog in English, Russian, Spanish, French, Arabic, or Simplified Chinese
- **THEN** the selector and every state use bundled localized copy and logical alignment, including RTL Arabic

### Requirement: Refined Tag and access workflows are localized
All six bundled catalogs SHALL provide matching non-empty visible, validation, tooltip, empty-state,
and accessibility copy for Tag color and membership actions, access policies, role permissions, and
authorized Data Download selection. Technical tokens, permission IDs, and canonical colors remain
internal or verbatim only where they are data rather than user-facing labels.

#### Scenario: Audit refined workflows
- **WHEN** localization validation opens Tag actions, membership details, access policies, and Data Download in every locale
- **THEN** owned copy uses the active catalog without fallback keys, raw permission IDs, or unexpected English

### Requirement: PNG visibility controls are localized and accessible
The application SHALL provide complete bundled English, Russian, Spanish, French, Arabic, and
Simplified Chinese copy for the Tag selector, selection summary, search, bulk actions, empty state,
and **Hide Staffing Slots** checkbox. The selector SHALL support logical-direction placement,
keyboard focus, checkbox activation, Escape dismissal, and virtualized scrolling without relying
on color alone.

#### Scenario: Use the selector in RTL
- **WHEN** an Arabic user opens either PNG dialog and operates the selector with the keyboard
- **THEN** labels and controls follow RTL direction while focus, search, bulk selection, and dismissal remain complete
