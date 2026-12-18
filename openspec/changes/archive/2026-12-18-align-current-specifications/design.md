## Context

The state-transfer capability limits recovery to encrypted Restore. A few current requirements still describe earlier identity, validation, geometry and localization flows.

## Goals / Non-Goals

Align supported workflows and keep their existing invariants. Preserve historical change records, the current data model and all runtime paths.

## Decisions

Modify full requirements to preserve their scenarios. Distinguish new UUID assignment from identity preservation on Restore. Extend the existing offline contract test with specific positive workflow phrases. A blanket prohibition would also catch explicit exclusions and TypeScript language terminology.

## Risks / Trade-offs

Text checks detect known wording, not all semantic contradictions. Review related capabilities together. A failure only blocks validation and leaves deployment data untouched. The existing test already reads the files locally, so there is no additional network or runtime cost.
