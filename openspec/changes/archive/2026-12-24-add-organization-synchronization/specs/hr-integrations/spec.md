## ADDED Requirements

### Requirement: Opt in to system team synchronization
Only a Super Administrator SHALL enable structure writes by confirming a preview with the source-specific switch selected. The default SHALL preserve all Views.

#### Scenario: Transfer a member
- **WHEN** an opted-in source reports an accepted assignment change
- **THEN** only source-managed memberships and positions in the system View are reconciled

#### Scenario: Change leadership
- **WHEN** an accepted assignment explicitly identifies one leader
- **THEN** manager scope follows the updated canonical team without changing account roles

#### Scenario: Ambiguous tree
- **WHEN** a parent cycle, conflicting leaders or unresolved assignment prevents a safe projection
- **THEN** team changes are held for review without affecting other teams or suspensions
