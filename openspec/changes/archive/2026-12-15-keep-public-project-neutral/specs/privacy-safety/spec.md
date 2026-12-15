## ADDED Requirements

### Requirement: Public examples use fictional identities

The project SHALL present itself as an independent open source product. Examples SHALL use
fictional identities, `example.test` email addresses, and reserved phone numbers. Contributor
guidance MUST cover public attribution, required credits, and review of visual materials.

#### Scenario: Example email validation

- **WHEN** a test source or screenshot fixture contains a literal email outside `example.test`
- **THEN** the fixture check fails with the file path and omits the contact value

#### Scenario: Contributor prepares public materials

- **WHEN** a contributor follows the publication guide
- **THEN** the guide covers fictional examples, public Git identity, image content and metadata, and attribution for supported integrations
