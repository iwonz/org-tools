## Context

The same authorized projection drives both dense administrative screens and a spatial editor. Existing tests pin the old palette and rail. Responsive widths, roles, locales and canvas output remain contractual.

## Goals / Non-Goals

- Make account identity, destination search, current location and primary action easy to locate.
- Provide one locally rendered visual language for both themes and all six locales.
- Keep existing server, document, export, virtual list and permission boundaries. Do not introduce a global directory index or remote dependencies.

## Decisions

- Build navigation search from the already filtered product tabs. Use the existing modal and focus primitives with a guarded shortcut so typing and nested dialogs retain ownership. Keep Administration in the account menu.
- Use a shared local mark, understated surface lines, violet signals and clear type hierarchy. Inset desktop content inside the existing workflow area, retaining available space on narrow screens. Keep card boundaries at the workflow level and fine separators for rosters.
- Paint a dot at each grid interval using the existing transform. Give floating tools a shared edge and shadow. These are viewport decorations and do not enter the PNG renderer.

## Risks / Trade-offs

- Insets and translated labels consume space. Check compact and expanded navigation, narrow layouts, RTL and independent split scrolling.
- Shared styles can leak into rendered nodes. Scope roster and toolbar rules and retain node and tag geometry. Compare the gallery in both themes and run export tests.
- Keyboard shortcuts may conflict with forms. Ignore text entry and modal contexts and retain a visible trigger.

## Migration Plan

Deploy the new client with refreshed gallery and regression tests. Existing account preferences and drawings require no migration. A previous client build can restore the former appearance.
