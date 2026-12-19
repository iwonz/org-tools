## ADDED Requirements

### Requirement: Targeted edits preserve the authorized baseline
Existing Employee, Tag, field and View replacements MAY travel as one record. The server SHALL validate its identity against the authorized baseline and apply the existing document and permission checks. Compact results SHALL reconstruct the current authorized projection on the exact initiating baseline. If visibility changes, the response MUST carry the new authorized projection.

#### Scenario: Edit one record
- **WHEN** exactly one existing record changes without collection or order changes
- **THEN** the browser can send only the changed record and both revisions
- **AND** the response omits unrelated rows when their projected values remain identical

#### Scenario: Move one Unit
- **WHEN** a Super Administrator changes only one Unit position and update timestamps
- **THEN** the server can update the matching Unit without materializing the organization or reading avatars
- **AND** audit and notification commit with the new revision

#### Scenario: Reject a stale targeted edit
- **WHEN** either revision differs or the record is outside the authorized baseline
- **THEN** the command cannot overwrite newer or hidden state
