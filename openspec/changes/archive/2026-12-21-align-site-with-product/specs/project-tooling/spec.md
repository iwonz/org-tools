## MODIFIED Requirements

### Requirement: Public product landing page
The project SHALL publish an English marketing site from main at the repository Pages path. It SHALL offer an illustrated introduction, a keyboard-accessible gallery of synthetic product screenshots and a working installation path. All page resources SHALL be local. The artifact SHALL contain only explicitly selected public files. The authenticated application SHALL remain a separate server deployment.
The site SHALL use the application's light palette, local Noto Sans typography and teal selection controls. The README and site SHALL share an illustration in the style of the product editor.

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
