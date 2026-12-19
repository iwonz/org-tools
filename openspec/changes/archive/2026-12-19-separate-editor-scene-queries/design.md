## Context

The Editor tab combines row measurement and search, spatial queries, clipboard subscriptions and selection handlers in a single large component. A gesture change forces readers to navigate unrelated rendering decisions.

## Goals / Non-Goals

Keep the tab as the integration point for store access, viewport state and UI composition. Move derived queries and input lifetimes into the existing Editor feature. Preserve document, DOM, PNG and authorization behavior.

## Decisions

Use typed hooks called in the observed render. Derive search, export source and row metrics together. Keep the viewport, unit and connection indexes and preview queries in the same scene hook. Put Unit, Employee and slot selection in one row handler hook. Keep all keyboard timers with the listeners that schedule them. Only expose the feature entry point to the tab.

## Risks / Trade-offs

Changed memo dependencies could invalidate previews or use stale geometry. Retain the prior data references and ordering. Exercise root selection and pinning, then compare the existing gallery and regression scenarios.
