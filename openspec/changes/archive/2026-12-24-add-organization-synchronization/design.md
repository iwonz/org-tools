## Context

Leadership and membership in the system View determine manager access. Local Views, layouts and manual memberships can have independent owners.

## Goals / Non-Goals

**Goals**

Create and update managed teams only after an explicit preview. Reconcile employee membership, positions and explicit leaders by external keys, without touching local teams.

**Non-Goals**

No inferred managers, role grants, upstream writes, automatic team deletion or changes to custom Views.

## Decisions

Keep the switch off for all existing and new sources. Persist department ownership and a fingerprint of managed fields. Create independent system teams with the existing layout algorithm. Preserve manual presentation and staffing data.

Only use employees resolved by the lifecycle pass. Defer inconsistent hierarchies, ambiguous leaders, missing references, local membership edits and invalid canvas attachments. A held structure cannot grant access. Still process confirmed account suspensions.

Include the team diff and authority warning in review. Commit the validated canonical document, security revision, source links and audit together.

## Risks / Trade-offs

A held tree can leave an older assignment in place. Show a clear source warning until a complete snapshot can be applied. Removing a source releases ownership without deleting local data.
