## Why

The short workflow list needs no separate search or repeated workspace heading. Administrators
need to see who acted and which resource a policy targets. Relationship-limited fields and nested
writes need consistent enforcement throughout the server authorization path.

## What Changes

- Remove destination search and its shortcut, shorten the collapse label and keep local searches.
- Separate policy resources by kind, expose inheritance and distinguish read and write choices.
- Group audit events by day, identify accounts and filter the full history with bounded pages.
- Check role, scope and policy boundaries in server responses and mutations with regression tests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-chrome` simplifies the sidebar and content heading.
- `organization-editor` describes direct navigation in the responsive shell.
- `authorization-and-access-control` defines policy editing, event review and access checks.

## Impact

The UI, localized catalogs, admin API, projection and mutation checks, tests and gallery change.
Account resolution stays within Administration. No new identity data is persisted. Existing roles,
backups, preferences and export formats remain compatible. This excludes new roles, telemetry,
schema migrations and deployment changes.
