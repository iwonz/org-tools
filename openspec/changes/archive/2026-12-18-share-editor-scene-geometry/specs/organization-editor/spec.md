## ADDED Requirements

### Requirement: Shared Editor connection and attachment geometry
The Editor and PNG renderer SHALL use the same geometry functions for hierarchy paths and external canvas anchors with each renderer supplying its own authorized bounds and row layout. Gesture previews SHALL be transient until committed.

#### Scenario: Render a hierarchy
- **WHEN** a parent and child are rendered with identical bounds in either layout direction
- **THEN** SVG and PNG use the same endpoints and control points

#### Scenario: Resolve a row anchor
- **WHEN** the selected layout omits a row or its Unit is collapsed
- **THEN** the omitted row has no anchor and a retained collapsed row uses the Unit edge

#### Scenario: Cancel a drag
- **WHEN** the user previews a transform and cancels it
- **THEN** the source elements and durable history remain unchanged
