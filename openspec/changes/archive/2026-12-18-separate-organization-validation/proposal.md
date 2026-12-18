## Why

The repository fabricates editor and Download preferences to parse each document. This couples server validation to UI defaults and duplicates graph preparation.

## What Changes

Provide a direct organization parser. Split graph and preference references, reuse indexes in combined parsing and move browser effects to client output.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `single-state-runtime` Independent organization validation.

## Impact

No wire format, storage or permission changes. Preserve the existing deployment and all account projection boundaries.
