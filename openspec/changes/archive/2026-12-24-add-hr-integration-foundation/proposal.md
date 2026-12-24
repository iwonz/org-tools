## Why

Administrators need one place to prepare independent employee feeds before enabling any exchange.

## What Changes

- Manage isolated source profiles, sealed credentials, scheduling preferences and a bounded activity log in Administration.
- Require Super Administrator access. Changes disable scheduling until a connector verifies the source.

## Capabilities

### New Capabilities

- `hr-integrations` — Manage isolated source profiles, sealed credentials, scheduling preferences and a bounded activity log in Administration.

### Modified Capabilities

None.

## Impact

New server, UI and PostgreSQL migration. Profiles belong to the installation and are cleared on restore. No remote reads or employee writes in this phase.
