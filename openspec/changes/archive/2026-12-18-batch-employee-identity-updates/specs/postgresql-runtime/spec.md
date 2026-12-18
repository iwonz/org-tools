## ADDED Requirements

### Requirement: Bounded identity and preference persistence
While holding the organization lock, the server SHALL validate the full candidate for duplicate normalized emails, compute changes by Employee UUID, and update only affected identities in a bounded number of statements. Account linking SHALL serialize with these writes. Account preference event creation SHALL use only the current revision columns from the organization row.

#### Scenario: Move a diagram element
- **WHEN** the candidate retains every UUID and normalized email including a roster of 20,000 Employees
- **THEN** the organization transaction issues no identity or account-link synchronization statements

#### Scenario: Change unlinked identities together
- **WHEN** a valid replacement adds, deletes or swaps unlinked emails
- **THEN** the index matches the committed document in at most three identity synchronization statements without touching unrelated rows

#### Scenario: Reject an inconsistent replacement
- **WHEN** a normalized email repeats or a linked identity would be removed or changed
- **THEN** the transaction rejects the entire change before writing the index

#### Scenario: Save preferences
- **WHEN** the server emits an account UI event after authorization
- **THEN** it records the event with both current revisions without reloading either JSON document for the event
