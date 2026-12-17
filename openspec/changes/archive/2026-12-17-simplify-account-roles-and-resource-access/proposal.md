## Why

Separate role grants, scopes and broad write defaults make access difficult to predict. Audit can appear empty when a separately mounted history route is unavailable, and a document save does not explain which resources changed.

## What Changes

- **BREAKING** Replace configurable roles with Employee and Super Administrator. Convert other accounts to Employee and retain individual operations.
- **BREAKING** Replace audience scopes and role IDs with exclusive resource relationships and named accounts. Start with administrator-only resource editing. Keep structural operations separate.
- Load history through Administration and record attributable resource changes without values.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authorization-and-access-control`: simplify role and policy decisions, migrate existing grants and expose actionable audit history.
- `interface-localization`: localize the fixed roles and relationship controls.

## Impact

Checked PostgreSQL migration, current-schema backups, Administration API, authorized projections and mutation checks, six catalogs, documentation and browser coverage. No new runtime services.
