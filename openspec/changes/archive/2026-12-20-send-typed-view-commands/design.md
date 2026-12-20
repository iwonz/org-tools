## Context

A single text edit rebuilds and serializes the entire local state and transmits an entire View.

## Goals / Non-Goals

Capture lightweight immutable change baselines and add typed View operations. Validate server patches and reconcile narrow acknowledgements. Check stale and malformed commands, permissions and large editor payloads.

## Decisions

A single canvas update or deletion, Unit replacement or settings change SHALL send a typed patch on the exact authorized View and both revisions. Acknowledgements SHALL use authorized data and fall back to the full projection on other changes. The server SHALL retain graph validation and authorization.

## Risks / Trade-offs

Hold references to immutable shallow store inputs at save boundaries. Compute targeted commands before full serialization. Structural and concurrent edits retain the existing fallback and revision checks. Accept only fixed paths, positions and IDs.
