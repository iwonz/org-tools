## ADDED Requirements

### Requirement: Org Tools uses one local product mark
The browser icon, authentication surfaces and sidebar SHALL use the same locally bundled vector monogram. The mark SHALL retain its shape in both writing directions and themes. It MUST NOT duplicate the accessible product name or replace identity provider artwork.

#### Scenario: Recognize the product before and after authentication
- **WHEN** a user opens the sign-in page and then the workspace
- **THEN** the product mark matches the browser icon and occupies its reserved 36 pixel and 32 pixel squares respectively
- **AND** the product name remains available as text

#### Scenario: Use the compact sidebar
- **WHEN** the sidebar is collapsed or restored in either writing direction
- **THEN** the mark keeps its size and orientation without introducing a focus target
