## Context

React DOM 19.3 and its types require matching React packages. Resolving only the renderer
can leave an incompatible UI runtime in the lockfile.

## Goals / Non-Goals

Keep the supported dependency graph reproducible without changing user data or weakening checks.

## Decisions

Keep the runtime pair at one patch version. Align both declaration packages on the same minor
line. Resolve peers against the current Next.js version and verify server rendering and hydration.

## Risks / Trade-offs

A mismatch can break the initial render. Check the installed versions before browser tests and
keep existing diagnostics active. Application state and network behavior remain unchanged.
