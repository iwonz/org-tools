## Why

PostgreSQL 18 needs to traverse its bind mount after it drops privileges. A private host-owned
mount can block startup on Linux. Static CI currently starts that database unnecessarily, and
browser evidence depends on development compilation during the first requests.

## What Changes

- Prepare a traversable PostgreSQL mount beneath the private storage directory.
- Keep static checks independent of service startup and exercise real startup in runtime jobs.
- Use the built application for browser and gallery checks, with isolated data and readiness
  checks. Preserve the development probe and exact screenshot comparisons.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `container-delivery` — Specify safe traversal of generated storage on Linux.
- `project-tooling` — Define runtime isolation for static and stateful validation.

## Impact

This affects environment initialization, Compose validation, CI jobs, regression tests, and
documentation. It changes no application features, permissions on existing deployments, data
formats, exports, migrations, or public API. It adds no external integration or dependency.
