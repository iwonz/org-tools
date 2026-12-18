## Context

Administration currently combines decoding, directory reads, account and policy changes, and repeated audit and revision paths. A new command can omit an effect or duplicate it.

## Goals / Non-Goals

Keep authorization, reauthentication and the transaction in Administration. Isolate a strict decoder, read model, resource policies and account operations. Supply explicit results to a single audit and revision path.

No wire format, storage or permission changes. Preserve the existing deployment and all account projection boundaries.

## Decisions

Place access-specific operations and PostgreSQL reads behind one server module. Pass the transaction client to every handler. Return targets independently of client responses. Route registration review through the existing enrollment owner and use a single bulk grant insert.

## Risks / Trade-offs

Keep the last administrator lock and all existing reference checks. Validate outcomes and rollback with a transaction double. Avoid exposing private handler paths to HTTP routes.
