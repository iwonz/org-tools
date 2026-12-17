## Context

Creating a View updates the document and the active View in one local action. The browser posts the organization immediately and debounces the account UI write. The UI endpoint correctly projects references against the last committed document. A faster UI request therefore loses the selection. On peers, an organization refresh can also supersede an overlapping UI read.

## Goals / Non-Goals

Keep View selection durable and consistent across idle tabs of the same account. Retain the separate document and UI endpoints, permission checks, local undo history and existing notification mechanism. Avoid fixed delays and additional polling.

## Decisions

Hold a pending UI write while the local organization queue drains. Serialize only the latest preferences after successful acknowledgement, including changes made during a slow command. Keep the existing debounce for independent UI edits and the existing stale-read protections. A rejected command must not publish its dependent selection. A peer processes a subsequent UI notification after the outstanding document refresh so both reads cannot invalidate each other.

The server remains authoritative for accessible Views. No event contains a View name or document content. No new storage, database queries per write or runtime dependencies are needed.

## Risks / Trade-offs

Slow commands can delay preference persistence. Keep the pending state during the handoff and verify the order by holding a real command beyond the debounce in Chromium. Check peer selection, reload and existing delayed-read and deletion scenarios.
