## Why

The Administration tab combines a request lifecycle, multiple account forms and navigation. Closing an editor on a failed save discards context. A failed reload after a successful write leaves a stale screen with no retry.

## What Changes

Separate the observable directory controller from account forms and tab layout. Keep credentials within their requesting form. Preserve server authority, role definitions and navigation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authorization-and-access-control` One owner for Administration requests.

## Impact

No wire format, storage or permission changes. Preserve the existing deployment and all account projection boundaries.
