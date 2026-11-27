## Why

Accounts are currently signed out after eight idle hours or 24 absolute hours, which interrupts
normal use and requires repeated authentication. A successful sign-in should remain valid for 31
days unless the user or an administrator explicitly revokes it.

## What Changes

- Keep the opaque server session and matching browser cookie valid for 31 days from sign-in.
- Remove the shorter idle-expiry behavior while retaining the fixed 31-day absolute bound.
- Extend currently valid, non-revoked sessions to 31 days from their original creation during the
  forward migration so deployment does not cause an avoidable sign-out.
- Preserve immediate revocation for sign-out, account deactivation, password recovery or reset,
  administrative revocation, and Restore.
- Keep the existing private token-only cookie and PostgreSQL session storage; no additional user or
  organization data is stored or transmitted.
- Do not add a Remember me control, per-account duration setting, or user-facing text.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authentication-and-sessions`: Replace the eight-hour idle and 24-hour absolute expiration
  policy with one fixed 31-day sign-in lifetime while preserving revocation and cookie security.

## Impact

- Session issuance, authentication refresh, and cookie lifetime in `apps/ui/src/server`.
- A checked forward-only PostgreSQL migration for currently valid sessions.
- Authentication policy tests and affected browser coverage.
- Authentication and operations documentation in `docs/architecture.md` and `docs/usage.md`.
- No API shape, organization state, Backup format, dependency, localization, or public export
  compatibility changes.
