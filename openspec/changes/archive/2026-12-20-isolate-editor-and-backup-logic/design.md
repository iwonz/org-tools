## Context

Store helpers, document decoding and backup validation are coupled to large orchestration files. The import graph can mistake a directory for a file and miss edges through module entry points.

## Goals / Non-Goals

Resolve directory imports in the production graph and add regression coverage. Separate editor history, placement and canvas parsing from orchestration. Encapsulate backup validation, archive and transaction responsibilities in the backup module. Update ownership, affected tests and architecture guidance and verify end-to-end behavior.

## Decisions

Production architecture checks SHALL resolve directory imports to tracked TypeScript entry files and include them in layer and cycle validation. Editor placement and history helpers, canvas parsing and backup transfer details SHALL live behind module entry points. Public behavior, file format and transactions SHALL remain unchanged.

## Risks / Trade-offs

Resolving more edges can expose cycles. Preserve explicit dependencies and keep private helpers independent from their public barrel. Verify editor rendering, state and complete backup round trips.
