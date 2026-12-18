## Why

The Editor duplicates connection curves and external anchor decisions in the interactive scene and the image renderer. Gesture math, card rendering and browser effects are interleaved in a single component.

## What Changes

Share pure scene geometry. Extract gesture preview math and stable scene components from the Editor tab. Preserve layout, export scope, undo, keyboard behavior, persistent documents and user controls.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `organization-editor` Shared Editor connection and attachment geometry.

## Impact

No wire format, storage or permission changes. Preserve the existing deployment and all account projection boundaries.
