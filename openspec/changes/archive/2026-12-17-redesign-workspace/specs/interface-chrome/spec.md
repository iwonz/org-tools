## MODIFIED Requirements

### Requirement: Application chrome uses a restrained layered visual system
The application SHALL use a theme-aware collapsible sidebar, a compact location header outside
Editor, and clearly delineated workflow surfaces. Editor SHALL omit the shared 64 px header and use
that height for its canvas. Violet actions, selection and focus SHALL remain distinguishable from
destructive and calendar-event colors in both themes.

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
- **THEN** violet accents and a soft active fill distinguish the current choice and keyboard focus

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

## ADDED Requirements

### Requirement: Search readable destinations
The sidebar SHALL expose a localized destination search over permitted product tabs only. Search SHALL
work locally in either sidebar width and support keyboard selection, dismissal and an empty result.

#### Scenario: Switch workflows
- **WHEN** a user opens destination search via the sidebar or Control/Command+K and filters by a localized name
- **THEN** only matching readable workflows are offered and Enter opens the highlighted workflow

#### Scenario: Leave search
- **WHEN** a user dismisses search with Escape and reopens it
- **THEN** the complete authorized list is restored without navigating or issuing a directory request

#### Scenario: Preserve input ownership
- **WHEN** a text field or another dialog owns input
- **THEN** the keyboard shortcut does not open destination search
