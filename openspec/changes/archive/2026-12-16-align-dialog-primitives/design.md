## Context

A workspace override forces a focus provider with an older interface into newer dialogs. React
reports a missing context value when a user opens a dialog.

## Goals / Non-Goals

Keep the supported dependency graph reproducible without changing user data or weakening checks.

## Decisions

Use matching upstream dependencies for modal surfaces instead of overriding their internal
providers. Check the resolved packages and keep all runtime diagnostics enabled. On reload, wait for the account UI to finish loading
before checking the persisted locale so a cold development bundle cannot race the assertion.

## Risks / Trade-offs

Separate focus stacks can break nested interactions. Exercise language selection, employee
editing and the gallery. No persistent state changes are required.
