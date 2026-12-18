# 0001. Product ownership within one deployment

Accepted.

## Context

Editor changes can affect View persistence, account preferences, authorized projections and PNG.
A filename cannot describe all these dependencies. The CI planning job runs before packages are
installed. The production graph covers a single application, shared types and a single PostgreSQL
transaction boundary.

## Decision

Keep the modular monolith and add one dependency-free ownership map in
`scripts/module-map.mjs`. Run `just modules` for the inventory and `just context <name>` for
production paths, capability references and test filters. OpenSpec owns product requirements.
This map owns validation selection. Explicit flat source entries cover the existing layout.

New encapsulated modules live under `client/features/<name>`, `client/runtime/<name>`,
`server/modules/<name>` or `lib/modules/<name>` inside the application source tree. The public
entry is `index.ts` or `index.tsx`. Keep implementation details private. Client features use
component dependencies and client runtime uses store dependencies. Foundational rules may only
use contracts, localization and other foundational rules. HTTP routes call server scenarios.
Server code owns authorization and write transactions. The client renders authorized data.
Shared controls and message catalogs retain their own directories.

When moving a flat source, remove its old mapping and move any additional consumer coverage to
the owning module. Use `dependsOn` when every change to a dependency needs consumer evidence.
The planner traverses dependents once and unions their tests. This models validation impact,
which may also arise from shared behavior without a TypeScript import.

## Consequences

Fast rejects missing ownership, stale paths, broken spec references, private cross-module imports,
wrong layer direction and cycles. Unknown product paths select all Core browser groups. Changes
to the map require Full. Keep the focused tests and representative planning examples current.
A new deployable would need a separate decision covering data boundaries, failure handling and
release coordination.
