## Context

Client requests, server declarations and shared types disagree on organization hashes, output authorization and refreshed access. Administration accepts arbitrary objects in the client and navigation decisions are duplicated.

## Goals / Non-Goals

Use one contract for organization writes, output requests, Administration and enrollment. Share the tab visibility function. Keep transport details and strict command decoding at the HTTP boundary.

No new endpoints, permissions, storage or external dependencies. Preserve status handling, session-bound CSRF, strict server authorization and existing JSON shapes. Keep database and product validation on the server.

## Decisions

Publish discriminated requests and success results alongside the shared authorization types. The client binds methods and routes to these types, retaining conflict status. The server decodes unknown envelopes before the existing document parser or administrative handlers. Share the ordered list of eligible tabs between UI normalization and navigation.

## Risks / Trade-offs

Static types do not validate an incoming document. Keep exact runtime shape, revision and hash checks and test the accepted variants, invalid inputs and header handling. Tab visibility remains advisory and never substitutes for server permission checks.
