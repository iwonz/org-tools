## Why

Small independent UI updates can leave the CSS processor and its compiler on different patch versions. A combined build must exercise the installed versions together.

## What Changes

- Integrate the reviewed virtualization, checkbox and PostCSS updates in sequence.
- Align Tailwind with the PostCSS compiler and verify the installed resolutions in regression tests.
- Document the compatibility check and validate the combined UI dependency tree.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-tooling` UI styles use one Tailwind compiler version.

## Impact

Update the UI workspace and its frozen lockfile. Preserve the existing catalog, checkbox and styling behavior and deployment contract.
