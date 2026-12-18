## MODIFIED Requirements

### Requirement: Clients converge through authorized events
The server SHALL publish account-specific authorized patches or refetch instructions after commits.
Security changes SHALL increment the security revision, invalidate bounded projection caches, and
prevent reuse of events or projections produced for another account or revision. A shared PostgreSQL listener SHALL wake streams after commit without carrying customer data. Streams SHALL check session validity, replay durable markers in order, fall back to periodic reconciliation and release subscriptions at cancellation. An interrupted stream SHALL close at most once.

#### Scenario: Revoke visibility in another tab
- **WHEN** an administrator narrows access while an affected account has an open session
- **THEN** the open client drops stale data through refetch or logout before another mutation can use it

#### Scenario: Abort an event stream
- **WHEN** the browser cancels an event stream while its asynchronous read is completing
- **THEN** the server releases the subscription without a duplicate close or unhandled runtime error

#### Scenario: Recover a missed notification
- **WHEN** the listener reconnects or a notification is lost
- **THEN** the stream catches up from committed events and filters out UI markers for other accounts
