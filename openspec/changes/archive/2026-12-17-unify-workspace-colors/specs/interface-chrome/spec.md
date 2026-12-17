## MODIFIED Requirements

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
