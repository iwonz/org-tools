## Context

Employees are global. A normalized identity tuple and the identity directory's unique nonempty email constraint both apply. Only a Super Administrator has the complete projection needed for the preview.

## Goals / Non-Goals

Review a bounded array locally, map top-level keys to editable fields and create or update only the chosen employees. Accounts, template definitions, team assignments, roles and catalog definitions stay untouched.

## Decisions

- Use a focused dialog on Employees. Parse a local file or pasted JSON only on request. Keep keys, examples, mapping, checks and selection in transient component state. Bound bytes, rows and keys. Paginate the preview independently of bulk selection.
- Match field keys automatically and let the user correct or ignore them. Resolve custom fields by stable IDs and options and tags against the current catalogs. Use the shared field validators on both sides.
- Build duplicate indexes once per review from the complete directory, then index each eligible row in source order. Always check identity and nonempty email. Optionally compare nonempty phone digits and normalized usernames. Show the first conflicting source row or a directory match.
- Default to creation only. In update mode, match against the original directory and show each change before submission. Reject ambiguous matches and multiple writes to one employee. Preserve absent and empty fields. Keep existing email identities stable so linked account addresses can only change in Administration.
- Submit only selected mapped values and rule flags through the existing authenticated command endpoint. Check role, both revisions and shape, re-run the same checks against the current organization, generate UUIDs on the server for new rows and apply the batch in one repository transaction. Preserve the active session check, identity constraints, grouped employee creation and update audit and revision notification. Refresh through the session after acknowledgement.

- Keep the full validation run reliable on busy hosts. Separate the independent launcher checks for image inputs and startup behavior, keeping the existing assertions and per-test timeout. Exercise the browser toolbox selection used by import tests.

## Risks / Trade-offs

An out-of-date review cannot be committed. Recompute it against the latest directory and require confirmation. Reject the entire batch on invalid data or conflicts. No optimistic inserts, external requests, raw input logs, new runtime dependencies, schema migrations or changes to Backup and Restore.
