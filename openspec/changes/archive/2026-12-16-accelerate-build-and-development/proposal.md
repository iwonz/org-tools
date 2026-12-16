## Why

Routine development rebuilds an image with Chromium, recreates installed packages, and compiles
every tab before it can display a sign-in form. Publishing the second architecture under emulation
also dominates delivery time. Contributors need a shorter loop and reproducible builds.

## What Changes

- Match dependency settings, reuse current images, and provide explicit rebuild, stop and clean commands.
- Separate browsers from development, use Turbopack with a webpack fallback and cache production builds.
- Defer feature code and editor-only font declarations to the corresponding tab.
- Build and publish one multi-platform manifest from native runners with independent caches.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `container-delivery` covers incremental images, native publishing and cache isolation.
- `project-tooling` covers repeatable startup and validation with either compiler.
- `interface-chrome` covers loading feature chunks and local typography.

## Impact

Changes affect Compose, Docker, CI, developer commands and UI loading. Existing state, permissions,
migrations, public APIs, exports and offline assets stay compatible. External storage stays private.
No telemetry, new hosting requirements or reduced validation coverage are planned.
