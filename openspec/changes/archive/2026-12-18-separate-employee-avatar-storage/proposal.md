## Why

An ordinary layout edit re-uploads and rewrites every embedded photo. A large roster spends most of the request budget on unrelated, unchanged fields.

## What Changes

Split avatar storage under the document lock. Reuse unchanged visible avatars on organization commands. Keep full embedded values for initial authorized reads and portable backups. Leave canvas images and other fields unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `postgresql-runtime` Store and reuse embedded Employee avatars by identity.

## Impact

One forward migration. Use matching-schema backups. Existing full commands remain valid. No changes to visible content, roles, downloads or remote dependencies.
