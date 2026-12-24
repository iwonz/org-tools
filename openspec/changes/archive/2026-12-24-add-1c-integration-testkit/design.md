## Context

CI already runs script tests inside the toolbox and builds a separate production image.

## Goals / Non-Goals

**Goals**

Exercise three distinct 1C contracts, staffing changes, future dates, paged reads and partial failures.

**Non-Goals**

Running 1C, verifying licensed configurations, or writing organization data.

## Decisions

Use a transient Node HTTP server in the toolbox with a loopback host port. Keep one isolated in-memory dataset per profile. Validate actions before replacing records. Limit records to 20,000 and cap response pages.

Represent the directory as related entity sets. Generate stable references separately for people and contracts. Use deterministic IDs and reversible events so tests can replay a case.

The manual live probe reads only explicit HTTPS metadata from an operator-provided endpoint. Use stdin for credentials, enforce size and time limits and discard bodies after reporting aggregate structure. No runtime dependency or cloud access in tests.

## Risks / Trade-offs

A simulator can drift. Label its profiles provisional and require separate live evidence before claiming compatibility.
