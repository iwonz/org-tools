## Why

An edit to one existing record currently serializes the whole authorized document. Moving a single Unit also loads unrelated Employees and avatars into the application process.

## What Changes

- Add typed single-record and Unit move contracts, strict envelopes and exact revision checks.
- Implement authorized partial persistence, compact responses and client reconciliation with a full-document fallback.
- Test stale writes, malformed shapes, access controls, audit, command size and document round trips. Document bounds.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `single-state-runtime` Targeted edits preserve the authorized baseline.

## Impact

Add exact-revision commands and compact results alongside the existing document API. Keep PostgreSQL as the only store. Retain whole-document processing for structural edits and permission-sensitive projections.
