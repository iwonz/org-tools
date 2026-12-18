## MODIFIED Requirements

### Requirement: The interface supports all six official UN languages
The application SHALL provide complete English, Simplified Chinese, Russian, Spanish, French, and
Modern Standard Arabic translations for every runtime label, status, empty state, dialog,
validation and persistence error, accessibility name, tooltip, plural, number, date, destructive
warning, and Calendar surface while leaving user-authored content unchanged. Product copy SHALL use
consistent Data Download, Backup and Restore terminology and SHALL NOT expose project, workspace, working-area,
manual document save, autosave, or agent-access terminology. Russian UI copy SHALL present Unit as Team with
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

### Requirement: Employee schema and Tag management are completely localized
All six bundled locales SHALL translate model dialogs, Employee and Unit-context field-group
headings, display-only token help, line-spacing number controls, per-format Reset actions, field
kinds, value types, hashing, requiredness, option lifecycle, the Tag edit dialog, full-spectrum
palette label, exact color input types and validation, custom-color value, named Tag colors, counts,
validation, accessible names, and custom filter controls without raw keys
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
- **WHEN** localization validation opens Employee model, Tags, Tag editing, Employee form, filters, output settings, and Calendar
- **THEN** every owned visible and accessible string uses the Russian catalog except allowed data and technical names
