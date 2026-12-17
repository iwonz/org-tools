## Context

The shell duplicates a small list of authorized destinations. A single resource menu mixes field
keys and organization labels. The audit table reads a recent slice and omits actor information.
The server builds a shared projection used by the shell and by export paths.

## Goals / Non-Goals

Simplify navigation, make a policy understandable before saving, attribute events and verify
read and mutation boundaries. Keep the existing permission registry, session model, database
and recovery format. Avoid separate audit identity snapshots and any external service.

## Decisions

- Keep one authorized tab list with existing responsive behavior. Remove the picker and shortcut
  together to keep record search local.
- Use a filtered resource list grouped by kind and a keyed detail pane. Show context and defaults
  from the resource ancestry. Keep explicit submission and a discard control. Empty audiences
  retain the Super Administrator bypass. The server remains authoritative for inherited limits.
- Request audit pages only from a Super Administrator route with parameterized filters and a stable
  time and ID cursor. Reuse existing actor IDs and the admin directory. Label unrecorded actors
  explicitly and keep raw event identifiers in details. Avoid copying names into permanent history.
- Check rendered fields per visible Employee, reduce public management identifiers, preserve
  concealed values in projection patches and enforce nested policies on writes. Keep complete
  management context on the server. Exercise positive and denial paths for built-in and custom roles.

## Risks / Trade-offs

Current names and email addresses can change. Keep the original IDs for correlation and avoid
attributing anonymous events to a person. Cancel superseded queries. Stable pages avoid shifting
offsets during concurrent writes. Test partial visibility, access changes, locale expansion and RTL.

## Migration Plan

No data conversion. Existing audit indexes, role IDs, policy keys and defaults continue to apply.
Ship the client and API together. Rollback requires no database work. Retain authorization fixes
when reverting presentation changes.
