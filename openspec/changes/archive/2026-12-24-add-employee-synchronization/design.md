## Context

The directory import already owns value conversion and duplicate rules. Source links and job leases are installation-local and must survive app restarts.

## Goals / Non-Goals

**Goals**

Reuse mapping and review, enable a schedule only after an explicit commit and keep links stable across renames.

**Non-Goals**

Lifecycle and organization changes are separate. No raw feed storage or upstream writes.

## Decisions

Use one guarded review protocol for manual and scheduled work. A digest of normalized input, rules, bindings and local revisions invalidates stale approvals. Store only rules, links and activity summaries.

Preserve an existing binding even when matching fields change. Reject missing targets, collisions and email replacements. Quarantine conflicting rows and report the issue on a fresh preview.

Claim a due source with a short PostgreSQL lease. Read outside transactions. Lock and recheck the source and organization before writing identities, document, audit and server events together.

## Risks / Trade-offs

A full read trades memory for repeatability. Limit responses, protect approval from concurrent workers and reject changes to expected capabilities.
