## Context

Super Administrators need an optional second factor that covers both sign-in paths without locking existing deployments out. Operators also need control of credential encryption and session length.

## Goals / Non-Goals

Add local time-based one-time password enrollment and a separate administrator policy in sign-in settings, short-lived challenges, local recovery, offline common-password checks, bounded session configuration and transactional credential rotation. Preserve existing login defaults and the eight-character minimum.

One checked PostgreSQL migration. No external requests or new dependencies. Factor registration and enforcement are installation-local and excluded from portable backups. Existing deployments remain compatible. No changes to Employee roles or provider claims.

## Decisions

Use RFC 6238 six-digit codes with 30-second steps and a one-step clock tolerance. Encrypt random seeds using domain-separated authenticated encryption. Serialize policy changes and factor counters in PostgreSQL. Link unconfirmed enrollment to one session for five minutes. Both first-factor paths issue restricted five-minute sessions under enforcement. Only the factor endpoints accept those cookies and require normal CSRF on writes. Rotate cookies on success. Revoke other administrator sessions on policy changes. Keep recovery in the trusted local terminal. Rewrap credentials during an exclusive migration. Bound new session lifetimes at issuance and check new passwords locally without changing verification.

## Risks / Trade-offs

Time-based codes require an accurate server clock. An operator who loses the factor uses local recovery. Restored accounts must enroll again under the destination policy. Document key backup and rotation order, rate limits and the scope of the local password list.
