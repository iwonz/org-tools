## Why

Entering a directory one employee at a time is slow and makes it hard to spot repeated records before saving.

## What Changes

- Let a Super Administrator map keys from a local JSON array to existing employee fields, inspect each decision and select new or updated records individually or in bulk.
- Check the directory and the batch for duplicates, then validate the selected data again in one authorized transaction.
- Keep raw source data and skipped rows out of network requests, logs and durable UI state.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `employee-model` defines field mapping, validation, optional updates, duplicate rules and selection.
- `state-transfer` distinguishes employee creation from complete recovery.
- `interface-chrome` places the dialog in Employees.
- `project-tooling` covers the new workflow in the maintained documentation and tests, including independent checks of browser toolbox startup and image cache inputs.

## Impact

The change affects Employees, shared validation, the command boundary and the six message catalogs. It adds no persisted format or dependencies. It does not replace state, create accounts or assign teams.
