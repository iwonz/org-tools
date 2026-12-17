## Context

The inline workspace illustration and static favicon have diverged. Small sizes leave little room for fine connectors.

## Goals / Non-Goals

Give Org Tools a distinct silhouette in both themes. Preserve the wordmark, layout, keyboard behavior, provider brands and all organization data.

## Decisions

Use one self-contained same-origin SVG with a circular outline and a T separated by open space. The existing workspace component reserves the current square at each size. The adjacent localized name remains the accessible label. The browser tab uses the same file. No state enters the asset and it makes no requests.

## Risks / Trade-offs

A static image can arrive after the text. Reserve its space and verify decoding before capture. Check legibility at 16, 32 and 36 pixels, light and dark backgrounds, right-to-left navigation and the full gallery. The localized name remains available if the asset fails.

## Migration Plan

Ship the SVG and its references together. No stored state or commands change. Rollback restores the previous source and screenshots together.
