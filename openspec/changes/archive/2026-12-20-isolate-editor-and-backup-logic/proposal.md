## Why

Store helpers, document decoding and backup validation are coupled to large orchestration files. The import graph can mistake a directory for a file and miss edges through module entry points.

## What Changes

- Resolve directory imports in the production graph and add regression coverage.
- Separate editor history, placement and canvas parsing from orchestration.
- Encapsulate backup validation, archive and transaction responsibilities in the backup module.
- Update ownership, affected tests and architecture guidance and verify end-to-end behavior.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-tooling` Verifiable module entry points.

## Impact

Resolve directory imports in the production graph and add regression coverage. Separate editor history, placement and canvas parsing from orchestration. Encapsulate backup validation, archive and transaction responsibilities in the backup module. Update ownership, affected tests and architecture guidance and verify end-to-end behavior.
