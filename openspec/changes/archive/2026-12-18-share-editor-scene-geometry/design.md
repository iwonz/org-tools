## Context

The Editor duplicates connection curves and external anchor decisions in the interactive scene and the image renderer. Gesture math, card rendering and browser effects are interleaved in a single component.

## Goals / Non-Goals

Share pure scene geometry. Extract gesture preview math and stable scene components from the Editor tab. Preserve layout, export scope, undo, keyboard behavior, persistent documents and user controls.

No wire format, storage or permission changes. Preserve the existing deployment and all account projection boundaries.

## Decisions

Use a foundational Editor entry for bounded geometry with explicit coordinates and lazy row access. Select and filter data before invoking geometry. Only the active layout can provide rows. Feature components own React rendering and transient gesture inputs. The tab still wires stores, event subscriptions and commit effects.

## Risks / Trade-offs

Joining renderers at the data layer would mix authorized sources. Share math only, preserve virtualization and index construction, and exercise the filtered image and interaction suites.

Interactive attachments used an inset hit box with a center four pixels above the exported row. Use the visible row surface for hover, preview and final anchors. Keep unrelated search and selection hit boxes intact.
