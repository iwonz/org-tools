## Context

The repository fabricates editor and Download preferences to parse each document. This couples server validation to UI defaults and duplicates graph preparation.

## Goals / Non-Goals

Provide a direct organization parser. Split graph and preference references, reuse indexes in combined parsing and move browser effects to client output.

No wire format, storage or permission changes. Preserve the existing deployment and all account projection boundaries.

## Decisions

Normalize the document once. Build and validate indexes for Employees, Tags, fields, Units and Views. Check live filters unconditionally. Use these indexes only when validating actual UI references. Move output helpers behind the client output module.

## Risks / Trade-offs

Keep projection exceptions explicit. Reject invalid references before persistence. Avoid a second walk when combining state. Preserve existing normalization and errors where possible.
