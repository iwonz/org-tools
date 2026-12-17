## MODIFIED Requirements

### Requirement: Repository changes complete one closed delivery lifecycle
Agents MUST carry each authorized repository change from a clean default branch through validation,
integration, SemVer release and verified publication. The repository SHALL provide executable
delivery automation. Explicit user limits and external blockers MUST be honored and reported.

#### Scenario: Clean current start
- **WHEN** an agent starts work
- **THEN** it fetches origin, fast-forwards clean main, checks equality with origin/main and resolves
  any active change before creating an isolated `change/<name>` branch

#### Scenario: Isolated OpenSpec implementation
- **WHEN** architecture, specifications, business logic or any other behavior may change
- **THEN** the agent creates or continues one matching OpenSpec change, reads proposal, design,
  delta specifications, tasks and relevant documentation before implementation and updates code,
  tests, documentation, locales, screenshots and task status together as applicable

#### Scenario: Editorial exception
- **WHEN** only editorial Markdown in the documented allowlist changes without altering a contract
- **THEN** the agent MAY omit OpenSpec and MUST still perform all other delivery steps
- **AND** ambiguous or expanded scope requires the full OpenSpec cycle

#### Scenario: Validated and archived change
- **WHEN** implementation is complete
- **THEN** the agent tests the implementation, synchronizes and archives applicable deltas, strictly
  validates the specifications and verifies there is no active change before integration
- **AND** Changed on the reviewed tree and any required local Full validation pass before publication

#### Scenario: Verify delayed UI synchronization
- **WHEN** release validation draws an arrow while a session refresh is pending
- **THEN** it waits for the successful save of that arrow's selection before sending a later peer
  preference and still verifies undo, redo and reload

#### Scenario: Integrated delivery
- **WHEN** the reviewed change is ready and publication is authorized
- **THEN** the agent integrates the validated revision into fresh main without rewriting history,
  pushes, verifies CI, Release and Container and waits for the generated SemVer release PR
- **AND** only the expected same-repository bot PR with verified version and changelog changes
  and passing CI and Full Regression on the current head may be merged with a head precondition
- **AND** the agent verifies the merge workflows, GitHub Release, tagged sources and public GHCR
  package, removes its merged branch and confirms clean matching refs

#### Scenario: Interrupted or blocked delivery
- **WHEN** the user limits publication, checks fail, evidence is stale or a service blocks delivery
- **THEN** the agent preserves unknown and unmerged work, identifies the exact incomplete step,
  resumes only with verified evidence and never reports partial publication as complete
