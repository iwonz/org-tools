## Why

Today a password and one external identity compete for the same account. People need several ways to reach their existing profile, and operators need provider-specific setup instructions.

## What Changes

- Preserve email, password, Employee, grants and UI while linking or removing additional OIDC identities from a profile.
- Assign the Employee role on activation. Reserve all later role changes for Super Administrators and retire group mappings without modifying existing account roles.
- Offer a provider setup dialog with local brand assets, per-product steps and a custom OIDC option.
- Keep provider credentials and subject identifiers out of profile responses. No implicit merging, external image loads, directory sync or password sharing with providers.
- **BREAKING** The checked forward migration preserves existing accounts and updates the current Backup schema. Authorized Download and PNG formats stay unchanged.

## Capabilities

### New Capabilities

### Modified Capabilities

- `authentication-and-sessions` covers authenticated linking, unlinking and initial password setup.
- `authorization-and-access-control` covers guided setup and role ownership.
- `backup-restore` preserves all external identity links.

## Impact

PostgreSQL, server authentication, recovery, administration, account menu, login, six catalogs, local SVG assets, tests and operator documentation change.
