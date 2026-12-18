## Context

Finding affected tests and specifications currently depends on filename fragments. Some View and audit controls select only the basic browser group. Unclassified imports can escape layer checks.

## Goals / Non-Goals

Provide a single product module map, explain ownership and dependent checks through Just, enforce known zones and public module entry points, and record the design decisions.

Developer tooling and agent guidance only. No new packages, application data, runtime requests, public formats, visual or deployment changes.

## Decisions

Use a dependency-free manifest readable by the CI planning job before installation. Map production paths to an owner, specifications, focused test filters and validation groups. Union the checks of affected consumers. Preserve existing broader checks for persistence, localization and shared primitives. Fast rejects unknown ownership, unknown layers and unsupported cross-module imports. Keep the CLI read-only except for invoking tests.

## Risks / Trade-offs

Stale mappings can skip useful feedback. Validate paths against tracked code, exercise representative plans and fallback conservatively. Keep complexity reporting advisory. Test tooling changes with Full against disposable data.
