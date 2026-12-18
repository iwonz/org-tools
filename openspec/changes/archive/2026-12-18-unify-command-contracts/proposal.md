## Why

Client requests, server declarations and shared types disagree on organization hashes, output authorization and refreshed access. Administration accepts arbitrary objects in the client and navigation decisions are duplicated.

## What Changes

Use one contract for organization writes, output requests, Administration and enrollment. Share the tab visibility function. Keep transport details and strict command decoding at the HTTP boundary.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `single-state-runtime` Share command envelopes and navigation eligibility.

## Impact

No new endpoints, permissions, storage or external dependencies. Preserve status handling, session-bound CSRF, strict server authorization and existing JSON shapes. Keep database and product validation on the server.
