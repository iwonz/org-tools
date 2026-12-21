## Context

The landing page, README artwork and browser checks share a small allowlisted set of public assets. The product shell defines the appearance of the editor and directory.

## Goals / Non-Goals

Use the light interface as the reference for the site and README. Preserve the six real screenshots, the illustrative overview, installation guide, accessible image enlargement and script-free navigation. Product behavior, stored preferences and authenticated resources stay outside the site.

## Decisions

- Match the application's light CSS values and local Latin Noto Sans files in the static publication. Compare the palette and font sources in tests so drift is visible. Do not load the application stylesheet, which controls document scrolling and depends on the product build.
- Center the introduction above a preview with the application's navigation pattern and teal selection state. Use the space below the image for navigation on small screens. Keep the overview and every screenshot reachable by link without JavaScript.
- Use one local, responsive illustration for the README and landing page. Represent unit relationships on a dotted canvas with initials, tags and a staffing slot. Keep all names fictional. Leave the actual captured screens unchanged.

## Risks / Trade-offs

Dense charts need room to read. Keep a legible enlarged view with zoom, test mobile widths, and visually inspect the desktop and narrow layouts. The illustration uses system font fallbacks in image contexts where an enclosing document's font is unavailable.
