## Context

The public site runs without a product installation. The application already has six catalogs, a browser language resolver and three appearance modes. The Pages job runs with Node alone.

## Goals / Non-Goals

Offer the same language and appearance choices with local assets and a compact header. Preserve the tour, enlargement and copyable setup guide. The English README, authentic captured screens, account preferences and runtime stay unchanged.

## Decisions

- Add a Landing namespace to each existing catalog. Include only that namespace and selected shared UI labels as escaped inert JSON at build time. Watch the catalogs in the Pages workflow. No runtime fetch or library is needed.
- Use native dialog controls with translated labels, language autonyms and focus return. Prefer a valid explicit selection, then browser languages with English fallback and the system color scheme. Store only explicit choices under site-specific keys. Handle unavailable storage without blocking the page.
- Keep English HTML and direct image and documentation links as a fallback. Share the README SVG as a local illustration in the page, translating its labels and applying the current theme. Keep diagram coordinates, names and command text stable in RTL. Mirror navigation and arrow keys. Preserve the source screenshots as captured.
- Bundle local Noto fonts and their licenses. Use the light and dark application tokens. Keep the install dialog behind a footer link and retain the MIT attribution there.

## Risks / Trade-offs

Long translations, mixed scripts, changing OS appearance and unavailable browser storage need browser coverage. Validate public file boundaries, initial preferences, each locale, dark contrast, narrow layouts, keyboard navigation and image zoom. Review the artifact after deployment.
