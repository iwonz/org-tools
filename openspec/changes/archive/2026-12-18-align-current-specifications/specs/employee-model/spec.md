## MODIFIED Requirements

### Requirement: Employee identity uses a stable UUID and a separate duplicate key
Every newly created Employee SHALL receive UUID v4. Restore SHALL preserve each validated Employee UUID. Duplicate detection SHALL use normalized first name, last name, and email with Unicode NFKC,
trimmed and collapsed whitespace, and locale-independent case-folding. Editing identity fields MUST
NOT change the UUID or relationship references.

#### Scenario: Edit Employee identity
- **WHEN** an identity edit has no normalized duplicate
- **THEN** the existing UUID and every Unit and UI reference remain unchanged

#### Scenario: Reject duplicate identity
- **WHEN** a create or edit matches another normalized identity tuple
- **THEN** the mutation is rejected atomically even though the UUID differs

### Requirement: Profile and avatar values are safe
The system SHALL allow only HTTP(S) profile links and bounded PNG, JPEG, or WebP data URLs for avatars.

#### Scenario: Unsafe values
- **WHEN** an Employee edit or a Restore candidate contains an executable profile scheme or unsupported avatar data URL
- **THEN** validation rejects the affected operation without rendering or requesting the value
