## Why

When a new Editor View takes longer to save than the preference debounce, the server projects the active View against the previous document. The creator sees the new View but other tabs and reloads show the system View.

## What Changes

- Wait for the organization command to commit before saving the dependent account preferences.
- Preserve a same-account selection when document and UI notifications arrive together.
- Exercise the ordering with a delayed command in a two-tab browser test.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `single-state-runtime` defines the order of document writes and dependent UI synchronization.

## Impact

The change affects authenticated browser synchronization. Keep authorization, server projections, API payloads, account boundaries and storage unchanged. No migration, additional persistent data, external traffic, change to exports or editor redesign.
