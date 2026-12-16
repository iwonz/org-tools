## Context

The organization has one role per account, unique normalized Employee email, strict session cookies and a checked PostgreSQL schema. Only a Super Administrator manages access. Existing accounts and bootstrap must continue to work.

## Goals / Non-Goals

Support several opt-in providers, password signup, one approval gate, automatic Employee creation, and a mandatory fallback role. Keep local administration, recovery and exports independent. Exclude passwordless administration, directory polling and automatic takeover of local identities.

## Decisions

- Use the server-only openid-client library for discovery, code exchange and signed token validation. Browser code performs an explicit redirect and a same-origin JSON completion request. Store expiring single-use state, nonce and PKCE material in PostgreSQL and bind the flow to an HttpOnly browser secret and provider-specific redirect. No browser SDK or third-party background requests.
- Keep issuer identity stable, require a verified email and identify accounts by issuer and subject. Accept exact ordered group rules with Employee as initial fallback. Exclude Super Administrator. Refresh the role at login and invalidate sessions when changing the provider or role. Keep local password authentication separate.
- Hold requests outside accounts so no sessions, permissions or cards exist before approval. Hash passwords immediately. Serialize activation with policy and organization writes, validate the complete Employee document when appending, initialize UI, audit and publish revisions together. Roll back conflicts. Repeat sign-in uses indexed identities.
- Use encrypted Backup for durable enrollment state, omitting transient flows and client credentials. Restore providers disabled until their credentials are replaced.

## Risks / Trade-offs

Open password signup without review grants read access to anyone with network access. Default to closed registration and required review. Without review, prevent unverified password registration from claiming an existing Employee. Show an explicit warning. Never auto-link accounts by email. Require a fresh OIDC login after approval to resolve current groups.

## Migration Plan

Apply a forward SQL migration. No provider or registration is active initially. Use a matching pre-upgrade backup and application for rollback. Keep existing administrative recovery available.
