## Context

The default network boundary excludes all remote organization services.

## Goals / Non-Goals

**Goals**

Check only operator-approved endpoints, report failures without payloads and preserve review requirements.

**Non-Goals**

No employee synchronization or credential transfer to other origins.

## Decisions

Allow exact configured HTTPS roots with a local exception for the development simulator. Accept only internal entity identifiers and GET. Bound pages, total bytes, rows and deadlines. Rebuild page URLs locally and refuse redirects.

Read sealed settings under session and role checks. Perform remote I/O outside transactions. Check session and source revision again before appending a diagnostic to the log and audit. Treat stale results as discarded.

## Risks / Trade-offs

Schema counts are diagnostic only. Configuration-specific mappings need live verification.
