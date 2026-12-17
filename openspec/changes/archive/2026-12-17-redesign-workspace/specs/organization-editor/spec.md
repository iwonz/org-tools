## MODIFIED Requirements

### Requirement: The generic editor retains five product surfaces
The application SHALL provide localized Employees, Units, Editor, Calendar, and Download surfaces in
that visual and keyboard order, with Editor active for a blank workspace, a local brand mark in the
sidebar, and consistent actionable top-level empty states. A populated Employees surface SHALL
show the total catalog count below search and SHALL additionally show the visible match count only
while search or filters are active. The populated Editor SHALL place Search, layout, hierarchy, and
Image export controls in one compact top logical-end toolbar surface, a View selector and lifecycle
actions at the top logical start, history plus viewport controls at the bottom logical start, and
tools at the bottom geometric center. Editor and Units SHALL operate on the same Unit document only
while the system View is active; custom Views SHALL keep independent Unit documents over the global
Employee catalog. The Editor canvas SHALL retain a distinct dotted background while the
sidebar, context header, and ordinary workflows use the layered shell system. Selected Team nodes
SHALL retain the same opaque background as their resting state and communicate selection only
through the existing semantic boundary. Layout and hierarchy commands SHALL use normal text weight
and place their thematic icon before the label. Closing Editor Search SHALL clear its query, and an
empty query SHALL render no explanatory result surface.

#### Scenario: Product navigation order
- **WHEN** the product shell renders in any supported locale
- **THEN** Download is the final tab after Calendar in both DOM and keyboard navigation order

#### Scenario: Empty workspace navigation
- **WHEN** the workspace has no Units or Employees in either supported locale
- **THEN** each of the five tabs remains reachable and shows the shared localized empty layout without controls that require absent data

#### Scenario: Feature-specific empty data
- **WHEN** Download has no Employees or Calendar has no birthdays or dated tags
- **THEN** the surface omits its data chrome and offers one relevant action through the header or shared empty layout

#### Scenario: Empty Org Editor
- **WHEN** the active View contains no Units
- **THEN** Unit-dependent layout and zoom controls are absent while View management, canvas tools, and full-View Image export remain available

#### Scenario: Sidebar application shell
- **WHEN** the product shell renders in light or dark theme
- **THEN** the expanded 240 px sidebar shows the product name, account, search, authorized destinations and footer controls
- **AND** outside Editor one 64 px header contains location, localized title and permitted contextual actions

#### Scenario: Narrow application shell
- **WHEN** the viewport is narrower than 1024 px
- **THEN** the sidebar uses a 64 px icon rail whose controls hide visible labels while retaining localized accessible names and tooltips
- **AND** the workspace and icon-only context action remain contained without page-level overflow or changing navigation order

#### Scenario: Populated Employee catalog count
- **WHEN** the Employees surface contains Employees and no search or filter is active
- **THEN** the localized total Employee count appears below the search field without a redundant Employees heading

#### Scenario: Filtered Employee catalog count
- **WHEN** Employee search or filters are active
- **THEN** the count line keeps the localized total Employee count and adds the localized visible match count

#### Scenario: Editor control surfaces
- **WHEN** current Units exist
- **THEN** View management is top-left, Search, layout, hierarchy, and Image export are top-right, history plus viewport controls are bottom-left without an internal separator, and tools are centered at the bottom
- **AND** every toolbar surface shares the same background, blur, radius, six-pixel padding, 48-pixel height, and 36-pixel control height with a subtle separation shadow

#### Scenario: Editor search placement
- **WHEN** Search is the inner-start control in the top logical-end group and the user opens it
- **THEN** the field expands inward on wide canvases or below its toolbar when horizontal space is limited
- **AND** the toolbar, input and search results stay within the canvas width
- **AND** no results surface appears until the user enters a non-empty query

#### Scenario: Zoom the canvas
- **WHEN** the canvas pans or zooms
- **THEN** the dots track the grid intersections at the adaptive spacing without changing snapping or exported images

#### Scenario: Selected Team node
- **WHEN** a Team node is selected or passively hovered in either theme
- **THEN** its computed background and opacity equal its resting presentation
- **AND** selection changes only the existing border color without a shadow, transform, or geometry change

#### Scenario: Close Editor search
- **WHEN** the user closes Editor Search
- **THEN** the field and results close together and the retained query becomes empty

#### Scenario: Neutral Editor canvas
- **WHEN** the Org Editor is visible in light or dark theme
- **THEN** its canvas uses a neutral-gray canvas background distinct from the root application surface
- **AND** Team nodes, selection, connectors, search, and viewport controls remain legible
