## Context

The fixed 31-day policy is enforced in PostgreSQL and on cookies issued by login or setup. The
forward migration extends valid session rows, but it cannot rewrite a cookie already stored by a
browser. Such a cookie can therefore disappear at its original 24-hour boundary even though the
server session remains valid.

Every authenticated API request already resolves the opaque cookie to one session row and passes
through the shared request context. The row contains the fixed absolute expiration timestamp, so
the server can reissue the same token with a `Max-Age` equal to only the remaining lifetime.

## Goals / Non-Goals

**Goals:**

- Align an already-issued browser cookie with the migrated session's remaining fixed lifetime.
- Apply the behavior centrally to successful authenticated responses.
- Keep the token HttpOnly and absent from bodies, JavaScript, logs, and audit values.
- Preserve sign-out cookie clearing and the fixed, non-sliding server expiration.

**Non-Goals:**

- Extending a session beyond 31 days after its original creation.
- Rotating tokens, changing CSRF behavior, or adding a background client timer.
- Changing public API bodies, database schema, user-facing text, or localization catalogs.

## Decisions

### Carry only expiry metadata out of authentication

`AuthenticatedSession` will include the absolute expiration timestamp already selected from the
session row. The raw token will not be added to that object. The shared request helper already owns
the cookie parsing boundary and can combine the request token with the authenticated expiry.

Returning the raw token in the session object was rejected because it would make accidental
serialization easier. A new database query was rejected because authentication already reads the
required timestamp.

### Stage bounded cookie renewal in request context

After successful authentication, the request helper will compute whole remaining seconds until the
absolute expiration and stage a `Set-Cookie` value in the request-local context. The API wrapper
will attach it to the successful response only when the route did not set its own cookie header.
Thus login/setup keep their initial 31-day cookie and logout's clearing cookie takes precedence.

Applying renewal in each route was rejected because it would be easy for a new authenticated route
to omit the behavior. Resetting `Max-Age` to a full 31 days on every request was rejected because
the browser cookie would become sliding even though the server session remains fixed.

### Preserve response and trust boundaries

The existing opaque token and Secure, HttpOnly, SameSite Strict, host-only attributes remain
unchanged. Renewal alters only the response header and performs no persistence mutation beyond the
existing last-seen update. There is no third-party request, client-accessible storage, new runtime
dependency, or observable API payload change.

## Risks / Trade-offs

- [Clock time passes between authentication and header construction] → Round the positive remaining
  lifetime down and never issue a cookie beyond the persisted absolute expiration.
- [Renewal overwrites sign-out clearing] → Apply the staged cookie only when the route response does
  not already contain `Set-Cookie`.
- [A response is reconstructed incorrectly] → Clone status, status text, headers, and body through a
  focused response helper with unit coverage.
- [More responses contain `Set-Cookie`] → Reuse the existing compact cookie value; no database or
  external request is added.

## Migration Plan

1. Deploy after the existing session migration and 31-day issuance policy.
2. The next successful authenticated request reissues an older cookie for the session's remaining
   lifetime without requiring another login.
3. Rollback removes renewal; server-side expiry and all revocation paths remain authoritative.

## Open Questions

None.
