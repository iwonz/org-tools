## Why

Administrators currently create each account and distribute a temporary password. Organizations need federated sign-in and a way to review new users before they see any organization data.

## What Changes

- Let Super Administrators manage multiple OIDC providers with ordered group rules and an explicit fallback role.
- Offer optional password signup and one approval policy for both kinds of enrollment. Link or create an Employee at activation.
- Preserve existing local login, bootstrap and recovery. Exclude SCIM, scheduled synchronization, email delivery and automatic merging of accounts.
- **BREAKING** The checked database migration changes the current encrypted Backup schema. Data Download and image formats stay unchanged.

## Capabilities

### New Capabilities

### Modified Capabilities

- `authentication-and-sessions` supports interactive OIDC and reviewed enrollment.
- `authorization-and-access-control` manages providers, signup, role reconciliation and decisions.
- `privacy-safety` allows explicit authentication with a configured issuer.
- `backup-restore` validates and restores enrollment data.

## Impact

Next.js routes, Administration, authentication UI, six catalogs, PostgreSQL, encrypted recovery, tests and operator documentation change. A server-only OIDC client exchanges protocol data with the selected provider only on sign-in.
