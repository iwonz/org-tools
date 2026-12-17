## Context

Existing read and write policies can both admit everyone because a second operation check gates edits. Dropping that check without migrating would grant unintended writes. The history client also depends on discovery of a separate API route.

## Goals / Non-Goals

Make edits predictable, keep individual operations, preserve least-data projection and make key mutations attributable. No deployment upgrade, remote logging or changes to OIDC group handling.

## Decisions

- Keep immutable Employee and Super Administrator identities. Convert old role-based reads to named readers before collapsing roles. Keep existing individual operation limits. Remove custom grant administration. Do not translate old broad writes into new rights.
- Select one relationship per target. Own card wins over direct leadership across any system membership. A Unit leader takes precedence over membership. Ancestors constrain inherited access. Named users are additive. Apply the same decision to projected controls and server changes. Keep creation, deletion, structure, model and exports as independent operations.
- Share the authenticated Administration route for audit paging. Retain the separate route for existing clients. Compare committed documents inside the write transaction and record kinds and actions without values. Separate empty history from retriable errors.

## Risks / Trade-offs

Subtree relationships narrow to direct managers. Snapshotting readers does not give new employees old role-specific rights. Legacy operation grants alone cannot authorize resource edits. Revoke sessions on transition. Keep previous events readable. Validate with independent browser accounts, SQL upgrades and negative tests.

## Migration Plan

Use the checked forward-only migration and invalidate security projections. Administrators review policies and opt into writes after upgrade. Restore previous data only on its matching release before migrating again.
