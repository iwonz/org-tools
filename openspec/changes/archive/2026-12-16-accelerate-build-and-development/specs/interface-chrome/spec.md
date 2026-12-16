## ADDED Requirements

### Requirement: Deferred feature assets

The shell SHALL request feature modules when their authorized tab opens. Locale typography MUST
remain local at startup. Deferred editor fonts MUST remain available to both display and PNG output.

#### Scenario: Enter the editor
- **WHEN** the user navigates to the editor after sign-in
- **THEN** the editor loads its local typography and produces the same layout and export

#### Scenario: An inaccessible tab was saved
- **WHEN** permissions exclude the saved tab
- **THEN** navigation selects an available tab without displaying the excluded feature
