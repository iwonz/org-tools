## Context

The Administration tab combines a request lifecycle, multiple account forms and navigation. Closing an editor on a failed save discards context. A failed reload after a successful write leaves a stale screen with no retry.

## Goals / Non-Goals

Separate the observable directory controller from account forms and tab layout. Keep credentials within their requesting form. Preserve server authority, role definitions and navigation.

No wire format, storage or permission changes. Preserve the existing deployment and all account projection boundaries.

## Decisions

The mounted tab connects one controller to the typed state transport. Invalidate old completions on teardown. Keep snapshots by reference and block overlapping writes until the reload settles. Report a refresh error independently from a command failure. Provide Users and Roles panels through the access feature. Draft values and temporary passwords belong to the forms.

## Risks / Trade-offs

A failed refresh can leave a stale snapshot. Expose a retry and block further directory writes until it succeeds. Server responses may arrive after navigation, so ignore results from obsolete lifetimes.
