## Why

Super Administrators need an optional second factor that covers both sign-in paths without locking existing deployments out. Operators also need control of credential encryption and session length.

## What Changes

Add local time-based one-time password enrollment and a separate administrator policy in sign-in settings, short-lived challenges, local recovery, offline common-password checks, bounded session configuration and transactional credential rotation. Preserve existing login defaults and the eight-character minimum.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authentication-and-sessions` Separate first-factor acceptance, enrollment, enforcement and product sessions.

## Impact

One checked PostgreSQL migration. No external requests or new dependencies. Factor registration and enforcement are installation-local and excluded from portable backups. Existing deployments remain compatible. No changes to Employee roles or provider claims.
