## Context

Buttons, controls, selections and most text already use CSS custom properties. Some fixed colors bypass these properties. PNG uses a stable light drawing palette independently of the current theme.

## Goals / Non-Goals

- Use a common palette in light and dark mode and support legible foreground/background pairs.
- Keep the layout, controls, saved theme choice, data colors, and existing image presets intact.

## Decisions

- Keep OKLCH tokens and reuse them for related surfaces and interaction states. Use quiet graphite neutrals and a deep teal in light mode with a lighter teal on charcoal in dark mode.
- Carry these colors through the local mark, initials, auth background, shadows, and canvas controls. Preserve recognizable destructive, warning, weekend, vacancy, and user-defined colors.
- Use the light interaction color for editor links and manager badges in PNG. Keep it independent of the browser's current theme.

## Risks / Trade-offs

- Theme changes can reduce contrast. Check actual foreground and background colors in both compiled themes alongside the existing geometry assertions.
- Avoid changing configured document colors or recoloring integration logos. Review the regenerated gallery and decoded export tests.

## Migration Plan

Ship client and gallery together. No stored values change and rolling back the client restores the previous palette.
