## MODIFIED Requirements

### Requirement: Accounts use unique Employee-linked email identities
Account email SHALL be normalized by trim, NFKC, and locale-independent case folding. Every active
non-Super-Administrator account SHALL link to exactly one Employee with that unique normalized
email, and an Employee SHALL link to at most one account. Only a Super Administrator MAY remain
unlinked. Linked Employee email changes SHALL use one reauthenticated Administration transaction,
and linked Employees SHALL NOT be deleted.

#### Scenario: Create a linked account
- **WHEN** a Super Administrator creates an account for an unlinked Employee with a unique email
- **THEN** the account stores the stable Employee link and receives a generated temporary password

#### Scenario: Prevent identity divergence
- **WHEN** an ordinary Employee edit or deletion would change a linked identity
- **THEN** the operation is rejected without changing the Employee or account
