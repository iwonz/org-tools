## Context

Org Tools currently issues an opaque session token whose SHA-256 digest is stored in PostgreSQL.
The database row has separate eight-hour idle and 24-hour absolute expiration timestamps, while the
host-only HttpOnly cookie has a 24-hour `Max-Age`. Authentication refreshes the idle timestamp on
every accepted request but never beyond the absolute timestamp.

The change crosses the browser-cookie and server-session trust boundary and must keep both sides
aligned. It also needs a forward migration so a valid session present during deployment does not
retain the old one-day limit. The token format, CSRF binding, authorization, audit, and explicit
revocation paths remain unchanged.

## Goals / Non-Goals

**Goals:**

- Keep a successful sign-in valid for exactly 31 days from issuance.
- Align the cookie lifetime and both persisted expiration bounds through one shared policy value.
- Extend only currently valid, non-revoked sessions without changing their tokens or account data.
- Preserve the existing secure cookie attributes and every explicit session-revocation path.

**Non-Goals:**

- Sliding sessions that can remain valid indefinitely through activity.
- A Remember me control, per-account duration, or administrator setting.
- Changes to session token, CSRF, Backup, account, organization, or API response formats.
- New user-facing messages or localization keys.

## Decisions

### Use one fixed 31-day lifetime

A shared server policy module will expose the 31-day lifetime in seconds and milliseconds. Session
issuance will set `idle_expires_at` and `absolute_expires_at` to the same timestamp, and the cookie
will use the same duration for `Max-Age`. Authentication will update only `last_seen_at`; it will no
longer apply a shorter sliding idle window.

Keeping the existing columns avoids a schema rewrite and preserves all active-session predicates.
Setting both bounds equal makes the persisted contract explicit: the session expires 31 days after
issuance regardless of activity. A 31-day sliding idle window was rejected because it could extend
a frequently used session indefinitely, weakening the bounded-session invariant.

### Extend valid sessions in a forward migration

The next checked SQL migration will update only rows that are non-revoked and unexpired at migration
time. Both expiration timestamps will become `created_at + interval '31 days'`. Expired and revoked
rows remain historical records and are not reactivated. The migration runner's advisory lock and
transaction preserve failure atomicity.

Leaving existing sessions unchanged was rejected because users signed in before deployment could
still be logged out under the old 24-hour limit immediately after the feature ships.

### Preserve the current trust boundary

The browser continues to receive only the opaque token in a host-only, HttpOnly, SameSite Strict
cookie, with Secure required in production. PostgreSQL continues to store only the token digest.
No session value enters logs, audit, Backup, or browser-accessible storage. All account-state and
explicit-revocation checks remain authoritative on the server.

### Verify policy and runtime behavior

Unit coverage will prove the shared 31-day duration and cookie contract. Runtime/browser coverage
will verify that a successful authentication returns the 31-day cookie. Migration validation will
exercise the new forward migration and restart path. The relevant capability specification and
operator documentation will state the same fixed lifetime.

The scenario contains no user-visible strings, validation messages, notifications, loading states,
or empty states, so no message catalog changes are required.

## Risks / Trade-offs

- [A stolen session token remains useful longer than before] → Preserve Secure, HttpOnly,
  SameSite Strict, host-only cookies and all immediate revocation mechanisms; retain the fixed
  absolute bound instead of sliding renewal.
- [Cookie and database expiry drift apart] → Derive both from one tested policy constant and assert
  the cookie `Max-Age` in authentication coverage.
- [Migration accidentally revives an invalid session] → Restrict the update to non-revoked rows
  whose idle and absolute timestamps are both still in the future.
- [A deployment rollback follows the data migration] → Older code may leave migrated sessions
  valid for up to 31 days, but all revocation checks remain effective; a destructive down-migration
  is intentionally not provided.
- [Longer-lived session rows increase the active index set] → One row per sign-in remains bounded by
  existing account behavior; no new query, join, payload, or derived index is introduced.

## Migration Plan

1. Apply the checked forward migration under the existing migration advisory lock.
2. Deploy the application using the shared 31-day issuance and cookie policy.
3. Validate migration/restart behavior and authenticate once to verify the cookie lifetime.
4. If application code must be rolled back, retain the forward data migration and use existing
   administrative or account revocation to invalidate any session that must end sooner.

## Open Questions

None.
