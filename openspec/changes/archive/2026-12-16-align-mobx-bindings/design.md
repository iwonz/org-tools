## Context

The React observer binding requires MobX 7. The stores still use the older annotation names.

## Goals / Non-Goals

Keep the supported dependency graph reproducible without changing user data or weakening checks.

## Decisions

Use named MobX annotations for identity and shallow collection tracking. Preserve the existing
transaction boundaries and observer components. Check both reactions and the server build.

## Risks / Trade-offs

Deep conversion can change identity and rendering cost for large documents. Exercise store tests
and browser workflows before integration. Failed installs leave persisted documents untouched.
