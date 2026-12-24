## Context

The Administration directory already restricts controls to Super Administrators. Feed settings and credentials need a separate request lifetime.

## Goals / Non-Goals

**Goals**

Manage multiple draft profiles, bounded intervals and recent history, with explicit save and removal.

**Non-Goals**

No background reads or employee edits before source verification and review.

## Decisions

Keep settings in PostgreSQL and seal credentials using a dedicated context bound to source ID, user and root. Forbid endpoint changes so a saved secret cannot move. Local simulation has no credentials.

Authenticate requests, recheck role and session inside transactions and require the current revision. Emit a value-free audit event atomically with each edit. Load history on demand in Administration and cap entries per source.

Treat source profiles as installation-local connections. Restore removes them before changing the organization, preventing subsequent writes to unrelated cards. No extra runtime packages.

## Risks / Trade-offs

Schedules stay paused while a profile is unverified. A new endpoint requires a new profile.
