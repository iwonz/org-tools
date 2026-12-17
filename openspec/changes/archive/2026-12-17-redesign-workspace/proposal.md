## Why

The current rail, dense lists and square grid make it hard to distinguish navigation, working content and canvas controls. A coherent workspace should expose destinations and account context and keep tools easy to find while editing.

## What Changes

- Introduce a branded, collapsible workspace sidebar with account context and keyboard destination search.
- Unify authentication, workflow headers, lists, forms, tabs, calendar, dialogs and empty states with soft surfaces and violet interaction cues across both themes.
- Use a dotted canvas and floating tool groups without changing saved diagrams or exports.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-chrome` covers workspace navigation, search, visual hierarchy and shared controls.
- `organization-editor` covers sidebar layout and editing chrome.
- `interface-localization` covers the location of locale controls.

## Impact

Changes affect the web UI, six catalogs, browser assertions and documented gallery. The account projection, APIs, persistence and deployment stay compatible.
