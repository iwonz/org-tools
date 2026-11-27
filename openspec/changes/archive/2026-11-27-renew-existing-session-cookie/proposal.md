## Why

The 31-day server migration extends an existing valid session row, but a browser cookie issued
before deployment can still retain the previous 24-hour `Max-Age` and disappear early. An account
that is already signed in should receive the same remaining fixed lifetime without signing in
again.

## What Changes

- Reissue the same opaque HttpOnly session cookie after successful authenticated requests.
- Bound each replacement cookie to the session's remaining server-side lifetime, so activity never
  extends the fixed 31-day expiration.
- Preserve explicit cookie clearing for sign-out and every existing server revocation rule.
- Keep tokens out of response bodies, JavaScript, logs, audit values, and persistent browser APIs.
- Do not add user-facing controls, messages, background third-party requests, or a sliding session.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authentication-and-sessions`: Align browser retention for already-issued valid cookies with the
  session's remaining fixed 31-day server lifetime.

## Impact

- Authenticated request context and response-header handling in `apps/ui/src/server`.
- Session expiry data returned internally by authentication, without changing public API bodies.
- Unit and browser coverage for bounded cookie renewal and sign-out precedence.
- No database schema, organization state, Backup, export, localization, or dependency changes.
