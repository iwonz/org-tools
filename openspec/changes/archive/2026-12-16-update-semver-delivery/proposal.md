## Why

The UI and screenshot tools resolve a vulnerable version of semver through sharp. The last stable
release also required manual image publication because the release job runs outside a Git checkout.

## What Changes

- Update the locked semver dependency for all sharp consumers and verify the dependency audit.
- Tell the release job which repository owns the Container workflow when it passes the new tag.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `container-delivery` — Dispatch the stable image build without relying on a checkout.

## Impact

This affects dependency resolution and the release workflow. Users get a patched dependency in
new builds. The existing audit policy and Release Please versioning stay in place. No changes to
private data, network access in the application, state, exports, or existing releases are needed.
