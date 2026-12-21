## Why

Visitors need to see how Org Tools helps them map teams and plan staffing before installing a server. The repository homepage points to an inactive site. The README makes readers work through operations before they see the editor.

## What Changes

- Present an English product tour, a concrete self-hosting path and accessible image previews on GitHub Pages.
- Lead the README with the product, a visual example and Docker quick start. Retain all nine featured frames and operational guidance.
- Keep the new site checks reliable under concurrent static analysis by bounding Vitest workers in the shared validation runner.
- Publish only static marketing assets from main. Preserve the authenticated application and its release process.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-tooling` allows an isolated marketing site and aligns documentation with the current gallery.

## Impact

Documentation, static assets, repository Pages settings, validation and one publication workflow change. There are no runtime, state format, API, dependency or export changes. Hosting an anonymous editor and collecting usage data are out of scope.
