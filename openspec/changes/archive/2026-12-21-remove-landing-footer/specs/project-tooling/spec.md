## MODIFIED Requirements

### Requirement: Public product landing page
The project SHALL publish a localized marketing site from main at the repository Pages path. It SHALL offer an illustrated introduction, a keyboard-accessible gallery of synthetic product screenshots and a working installation path. All page resources SHALL be local. The artifact SHALL contain only explicitly selected public files. The authenticated application SHALL remain a separate server deployment.
The site SHALL use the application's light and dark palettes, local Noto Sans typography and teal selection controls. The README and site SHALL share an illustration in the style of the product editor.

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

#### Scenario: Navigate the simplified site
- **WHEN** a visitor opens the page
- **THEN** the header offers the brand, documentation, theme, language and repository controls without a source badge, installation or release links
- **AND** the introduction leads directly to the preview without action buttons
- **AND** the page ends at the gallery without a footer or installation dialog
- **AND** visitors can reach setup instructions through the documentation and repository links even without scripts

#### Scenario: Choose language and appearance
- **WHEN** a visitor chooses English, Simplified Chinese, Russian, Spanish, French or Arabic
- **THEN** copy, controls, metadata, accessibility labels, the example chart and dialogs update in place, preserving the selected preview
- **AND** Arabic uses right-to-left navigation while captured images and chart geometry remain stable
- **WHEN** a visitor chooses light, dark or system appearance
- **THEN** the entire site including the example chart follows that mode and only system mode follows subsequent OS changes
- **AND** explicit choices persist independently of account settings when storage is available, with browser language, English fallback and system appearance as defaults
