## Why

Starting from JSON keys hides available employee fields and makes omissions hard to spot. Administrators need to recognize the same employee using a combination of imported values without accidentally editing someone who only shares an email.

## What Changes

- Show every built-in and configured employee field, with editable key choices, sample values, required indicators and an explanation for computed fields.
- Offer presets and a per-import builder combining fields with AND and alternative groups with OR.
- Explain matching criteria, missing values, ambiguity and directory conflicts in the preview. An occupied email outside the rule must never select a card to update.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `employee-model` defines the mapping inventory, presets, compound conditions and conflict behavior.
- `state-transfer` validates the chosen rule and re-evaluates it on the server.

## Impact

The employee feature, shared validation, import command decoder, six locales, usage guide and regression tests change together. No new dependencies, schema changes or stored templates.
