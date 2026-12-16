## ADDED Requirements

### Requirement: Views exclude Employees by Tag from team presentation
A View SHALL omit Employees matching any selected visible Tag from static and Live team rows, direct and subtree headcounts, and PNG output. Clearing the selection SHALL restore their original assignments. Staffing Slots and other Views SHALL retain their own presentation.

#### Scenario: Exclude and restore a tagged Employee
- **WHEN** the user selects an assigned Tag in View settings
- **THEN** matching Employee occurrences disappear and each affected team count is recomputed in that View
- **AND** clearing the Tag restores those occurrences.
