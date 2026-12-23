# interface-chrome Specification

## Purpose
Define the restrained layered shell, interaction states, workflow grouping, and overlay hierarchy.
## Requirements
### Requirement: Application chrome uses a restrained layered visual system
The application SHALL use a theme-aware collapsible sidebar, a compact location header outside
Editor, and clearly delineated workflow surfaces. Editor SHALL omit the shared 64 px header and use
that height for its canvas. Neutral graphite surfaces and a shared teal color family SHALL distinguish
actions, selection, focus and hierarchy in both themes. Destructive feedback, warnings and calendar
events SHALL remain visually distinct. The palette SHALL preserve user-defined colors and integration
artwork.

The interface SHALL use the locally bundled Noto Sans superfamily consistently: Noto Sans for
Latin/Cyrillic, Noto Sans SC for Simplified Chinese, and Noto Sans Arabic for Arabic. A font chosen
for an image-export artifact MAY differ only inside that artifact or preview.

#### Scenario: Light hierarchy
- **WHEN** a product workflow renders in the light theme
- **THEN** the header, workflow, internal groups, and semantic controls are distinguishable
  through restrained tone, typography, alignment, and spacing without floating repeated rows

#### Scenario: Dark hierarchy
- **WHEN** a product workflow renders in the dark theme
- **THEN** the same hierarchy and interaction states remain legible without bright layout islands,
  lost boundaries, or reduced text contrast

#### Scenario: Local visual system
- **WHEN** the application loads or a visual state changes
- **THEN** fonts, icons, colors, and effects come from bundled assets and local code without a
  third-party request

#### Scenario: Editor canvas height
- **WHEN** Editor is active
- **THEN** the shared content header is absent and the canvas owns the released height

#### Scenario: Uniform locale typography
- **WHEN** headings, body text, placeholders, native controls, portals, or template inputs render
- **THEN** the active locale's bundled Noto family member is used consistently without remote fonts

#### Scenario: Interaction palette
- **WHEN** a user selects a destination or focuses a control
- **THEN** teal accents and a soft active fill distinguish the current choice and keyboard focus

#### Scenario: Theme contrast
- **WHEN** the user switches between light and dark themes
- **THEN** the normal text, muted labels, selected navigation, primary button and destructive button
  foregrounds each maintain at least 4.5 to 1 contrast against their respective resting backgrounds

#### Scenario: Output colors
- **WHEN** a canvas with manager indicators and links is exported as an image
- **THEN** those indicators and links use the light interaction color regardless of the UI theme
- **AND** configured Tag, annotation and export background colors stay intact

### Requirement: Product workflows use purposeful grouping
Units, Employees, Calendar, Administration and Download SHALL group content in a rounded desktop
surface with a fine boundary and compact narrow layout. Split workflows SHALL distinguish panes
through tone and alignment. Calendar SHALL group its controls and month grid while retaining semantic
day boundaries. Editor SHALL use the full canvas with floating toolbar groups and bounded data nodes.

#### Scenario: Split workflow
- **WHEN** populated Units or Download renders adjacent source and detail panes
- **THEN** the panes share one workflow surface and distinguish rows without a card around each row

#### Scenario: Calendar workflow
- **WHEN** Calendar contains birthdays or dated tag events
- **THEN** its controls, Tag rail, and cells read as one bounded workflow while every day cell
  remains individually actionable and legible

#### Scenario: Editor workspace
- **WHEN** the Editor renders an empty or populated current structure
- **THEN** the canvas retains its full interactive area and distinct neutral background while its
  toolbar groups, nodes, selection, and focus states use the shared visual language

### Requirement: Shared controls and feedback are consistent
Shared controls SHALL use consistent heights, corner radii, text hierarchy, icon sizing, focus
rings, and disabled treatment across buttons, fields, choices, empty states, dialogs, popovers,
status feedback, and destructive actions. Primary actions SHALL be visually stronger than
secondary and icon-only actions, and every state SHALL remain identifiable without motion.
Thin resting edges MAY delineate fields and secondary actions. Elevation SHALL distinguish floating
tools, dialogs, popovers and the authentication panel from their background. In-flow list rows SHALL
remain flat. Interaction SHALL preserve geometry and a visible keyboard focus ring.

#### Scenario: Primary and secondary actions
- **WHEN** a workflow presents a main action beside supporting actions
- **THEN** accent, fill, boundary, and text treatment communicate their relative priority while
  retaining their existing accessible names and behavior

#### Scenario: Pointer and keyboard interaction
- **WHEN** a user hovers, presses, or keyboard-focuses an enabled control
- **THEN** one dominant cue communicates the state through restrained tone, foreground contrast, or
  a keyboard-only focus ring without adding a pointer-state border, outline, shadow, transform, or
  size change
- **AND** pointer-down geometry matches resting geometry for buttons, tabs, checkboxes, and menu rows

#### Scenario: Empty state
- **WHEN** a product has no relevant organization data
- **THEN** one calm icon surface, concise hierarchy, and one focused next action explain the empty
  state without adding unavailable controls

#### Scenario: Status feedback
- **WHEN** an error or informational status appears
- **THEN** its semantic color, icon-independent text, spacing, and owned boundary distinguish it from
  both the header and workflow content

### Requirement: Text controls use leading thematic icons
Every text-bearing button and tab that includes a thematic action or destination icon SHALL render
that icon before its visible label in DOM and visual order, except the explicitly configured
Download Continue action whose directional arrow SHALL follow the label. Icon-only controls and
controls without an icon SHALL remain unchanged. A disclosure chevron, sort direction, removal
mark, status badge, or count MAY remain after the label when its trailing position communicates its
distinct affordance or state. Icon order SHALL NOT change the control's accessible name, geometry,
responsive behavior, or interaction states.

#### Scenario: Thematic button or tab icon
- **WHEN** a text-bearing button or tab includes a thematic action or destination icon
- **THEN** exactly that thematic icon appears before the visible label without duplicating its accessible name, unless the control is Download Continue

#### Scenario: Download Continue action
- **WHEN** the Download workflow exposes its Continue header action
- **THEN** its directional arrow appears after the visible label while retaining the same geometry and accessible name

#### Scenario: Trailing affordance
- **WHEN** a button includes a disclosure, sorting, removal, badge, or count affordance after its label
- **THEN** the affordance retains its trailing position and the control retains its existing accessible behavior

#### Scenario: Narrow icon-only action
- **WHEN** a responsive text action hides its label at a maintained narrow width
- **THEN** the same thematic icon remains centered with the unchanged accessible name and tooltip

### Requirement: Repeated content remains scan-friendly and performant
Repeated content SHALL use alignment, compact spacing, subtle row separation where useful, and
interaction feedback instead of floating row tiles across Employee lists, filters, tag pickers, and
event lists. Existing virtualization, stable keys, content-driven measurement, wrapped tag
visibility, and bounded scrolling SHALL remain unchanged.

#### Scenario: Contiguous Employee list
- **WHEN** multiple Employees render in a virtualized list
- **THEN** rows remain contiguous and content-driven while a subtle separator and hover or focus
  state make row boundaries scannable

#### Scenario: Many Employee tags
- **WHEN** an Employee row contains tags that wrap across multiple lines
- **THEN** all tags remain visible, the virtualizer remeasures the content, and adjacent rows do not
  overlap

### Requirement: Download source and selection panes remain geometrically stable
At 768 px and wider, Data Download SHALL render source and selected-Employee panes at equal width.
Their source tabs and selected summary SHALL share the first horizontal row, and their two searches
SHALL share the next horizontal row. Switching Units and Employees MUST NOT change panel geometry.
Below 768 px the panes SHALL stack and each occupy half of the available workflow height without
horizontal overflow.

#### Scenario: Switch desktop source
- **WHEN** a user switches between Units and Employees at a maintained desktop width
- **THEN** both panes remain 50 percent wide and both search controls keep the same vertical position

#### Scenario: Use Download on a narrow screen
- **WHEN** Download renders below 768 px
- **THEN** source and selection panes stack as equal-height regions and every control remains reachable

### Requirement: Units detail panes use one compact alignment
At 768 px and wider, the Units hierarchy and Employee roster SHALL each occupy exactly half of the
workflow width. Their Unit-name and Employee searches SHALL share the same first-row vertical
position, height, and padding. The complete roster count and conditional filtered match count SHALL
appear immediately below the right search on its logical content edge; selected Unit identity and
breadcrumb SHALL follow before one contiguous Employee list. Below 768 px, the panes SHALL stack as
equal-height regions without horizontal overflow. The hierarchy SHALL begin directly at the
workflow content boundary, and search, count, breadcrumbs, and Employee rows SHALL share one logical
content edge.

#### Scenario: Populated desktop Units workflow
- **WHEN** a Unit with Employees renders at desktop width
- **THEN** both panes are equal width and both searches share one horizontal baseline

#### Scenario: Narrow Units workflow
- **WHEN** Units renders below 768 px
- **THEN** the hierarchy and roster are equal-height stacked panes with reachable controls

#### Scenario: Populated Units workflow alignment
- **WHEN** a Unit with Employees is selected at a maintained desktop width
- **THEN** its roster count is directly below Employee search and above Unit identity and breadcrumbs

#### Scenario: Contiguous selected-Unit roster
- **WHEN** a selected Unit contains both direct and descendant Employees
- **THEN** all matching Employee cards appear in one contiguous list without direct or descendant section headings
- **AND** one summary below search reports the complete total and conditional filtered match count

### Requirement: Employee management actions share the application header
The Employees section SHALL register authorized Employee model, Tags, Import JSON and Add
Employee actions in the shared header with leading thematic icons. Narrow headers SHALL retain
accessible icon-only actions and tooltips without changing header height.

#### Scenario: Open Employee management
- **WHEN** a user activates Employee model or Tags
- **THEN** the corresponding localized modal opens without replacing the Employees workflow

### Requirement: Navigation prioritizes Employees
The sidebar SHALL order Employees before Units while preserving the existing order of Editor,
Calendar, Data Download, and utility actions.

#### Scenario: Read the primary navigation
- **WHEN** the sidebar is expanded or compact
- **THEN** Employees is the first product section and Units is second with unchanged icon geometry

### Requirement: Tag color is expressed through restrained surface fill
Colored Tag chips and Tag-like controls SHALL use one low-chroma tonal fill and matching readable
foreground without decorative leading dots, added borders, or shadows. Neutral Tags SHALL retain a
neutral fill. Every Tag-like surface MUST use an 11 pixel font, 16 pixel line height, 8 pixel inline
padding, 2 pixel block padding, 6 pixel radius, and 6 pixel horizontal and vertical collection gaps.
A long logical Tag MUST render content-sized cloned decoration around each actual-font-measured
wrapped fragment. Hover, focus, active, and selected feedback SHALL not erase configured Tag identity
or change fragment geometry.

#### Scenario: Interact with a colored Tag surface
- **WHEN** a colored one-line or wrapped Tag surface is hovered, focused, activated, or selected in either theme
- **THEN** its configured fill remains recognizable, text remains readable, and the universal decoration geometry remains stable without a color dot

#### Scenario: Inspect a suffix inset
- **WHEN** a Tag surface ends with a date or count
- **THEN** measured content ends exactly 8 pixels before the surface's logical end edge in either writing direction

### Requirement: Authenticated startup is quiet and centered
While the server resolves session and projection state, the application SHALL show the established
centered icon-only accessible loading indicator. A logged-out installation SHALL transition to Setup
or Login, and a readiness failure SHALL transition to a localized blocking error without briefly
rendering organization data.

#### Scenario: Resolve an authenticated session
- **WHEN** the application waits for session bootstrap
- **THEN** one centered local indicator renders until the authorized shell or a logged-out state replaces it

### Requirement: Navigation reflects account access
The responsive sidebar SHALL preserve its compact and expanded geometry and current workflow order,
remove State Import/Export, and add an account menu. Administration SHALL appear only for a Super
Administrator inside that account menu and SHALL NOT occupy a product-navigation item. Workflow
actions SHALL render only when their command is permitted. Editor SHALL retain its full-height
canvas behavior. The account control SHALL appear above navigation with a visible linked
Employee avatar or account initial and expanded identity. New desktop accounts SHALL begin with an
expanded sidebar. Saved preferences SHALL take precedence. Theme and language SHALL remain
together in the footer.

#### Scenario: Render an Employee account
- **WHEN** an authenticated Employee opens the shell
- **THEN** only readable destinations and permitted actions appear and Administration is absent from both product navigation and the account menu

#### Scenario: Render a Super Administrator
- **WHEN** a Super Administrator opens the account menu
- **THEN** a localized Administration action opens Users, Roles, Access, Audit, and Backup without adding Administration to product navigation

#### Scenario: Restore an inaccessible Administration tab
- **WHEN** an account without Super Administrator access restores `administration` as its active UI tab
- **THEN** the shell selects the first readable product destination and does not request Administration data

#### Scenario: Choose a workflow directly
- **WHEN** the user opens the sidebar or switches workflows
- **THEN** no destination picker, global search shortcut or repeated workspace heading is present
- **AND** a short localized collapse action and each workflow's own record search remain available

### Requirement: Administration and authentication surfaces use consistent alignment
Administration SHALL align its icon-bearing tab list to logical start while preserving horizontal
overflow. The account password dialog SHALL use standard horizontal body padding. Login and Setup
SHALL center their icon, title, and description while preserving logical-start field and error
alignment.

#### Scenario: Open Administration in LTR and RTL
- **WHEN** a Super Administrator opens Administration in an LTR or RTL locale
- **THEN** the tabs align to logical start, show a thematic leading icon, and remain horizontally reachable at narrow widths

#### Scenario: Change the current password
- **WHEN** an account opens the password dialog on desktop or mobile
- **THEN** every field has the standard dialog body inset and remains keyboard accessible

#### Scenario: Open Login or Setup
- **WHEN** an unauthenticated installation renders Login or Setup
- **THEN** the heading group is centered while labels, inputs, errors, and entered values remain aligned to logical start

### Requirement: Logged-out and forced-password states are isolated
Setup, Login, and forced-password screens SHALL contain no organization navigation or values. They
SHALL retain responsive, RTL, keyboard, focus, error, and reduced-motion behavior and SHALL use only
bundled assets.

#### Scenario: Require password replacement
- **WHEN** a temporary-password session is established
- **THEN** only the localized password-change surface and Logout are reachable until success

### Requirement: Current dialogs preserve task context
The application SHALL preserve task context in authentication, account, Administration, Backup,
Restore, language, theme, product, and Editor dialogs. These dialogs use the established modal
focus, portal, overlay, spacing, and z-index hierarchy.
Nested popovers and selects SHALL remain above their owning dialog, and runtime blocking errors SHALL
remain above ordinary interaction layers.

#### Scenario: Open Restore confirmation
- **WHEN** a Super Administrator reviews a valid detached Backup candidate
- **THEN** the destructive confirmation traps focus, keeps its bounded summary visible, and remains above shell and canvas controls

### Requirement: Current transfer actions use permission-aware focused workflows
Backup/Restore SHALL remain inside Super Administrator Administration, while Data Download and Editor
export SHALL use their existing focused surfaces and effective permissions. These workflows MUST NOT
expose legacy State controls. Employee JSON import SHALL open separately from Employees for Super Administrators.

#### Scenario: Open complete recovery
- **WHEN** a Super Administrator activates Backup or Restore
- **THEN** focus enters the Administration workflow and returns to its trigger on close or completion

#### Scenario: Open authorized output
- **WHEN** an account activates Data Download or an Editor export it can use
- **THEN** the focused output surface contains only resources from its authorized projection

#### Scenario: Open the import dialog
- **WHEN** a Super Administrator opens Employees with an empty or populated directory
- **THEN** the import action opens a localized dialog with mapping, duplicate rules, a preview and bulk selection
- **AND** closing it returns focus to the action

### Requirement: Modal primitives share compatible focus context

Dialog, alert dialog, popover and select SHALL share compatible focus and dismissal layers.

#### Scenario: Interact with a nested control
- **WHEN** a user opens a dialog and interacts with a portalled control
- **THEN** focus follows the active layer and the provider emits no context warning

### Requirement: Deferred feature assets

The shell SHALL request feature modules when their authorized tab opens. Locale typography MUST
remain local at startup. Deferred editor fonts MUST remain available to both display and PNG output.

#### Scenario: Enter the editor
- **WHEN** the user navigates to the editor after sign-in
- **THEN** the editor loads its local typography and produces the same layout and export

#### Scenario: An inaccessible tab was saved
- **WHEN** permissions exclude the saved tab
- **THEN** navigation selects an available tab without displaying the excluded feature

### Requirement: Org Tools uses one local product mark
The browser icon, authentication surfaces and sidebar SHALL use the same locally bundled vector monogram. The mark SHALL retain its shape in both writing directions and themes. It MUST NOT duplicate the accessible product name or replace identity provider artwork.

#### Scenario: Recognize the product before and after authentication
- **WHEN** a user opens the sign-in page and then the workspace
- **THEN** the product mark matches the browser icon and occupies its reserved 36 pixel and 32 pixel squares respectively
- **AND** the product name remains available as text

#### Scenario: Use the compact sidebar
- **WHEN** the sidebar is collapsed or restored in either writing direction
- **THEN** the mark keeps its size and orientation without introducing a focus target
