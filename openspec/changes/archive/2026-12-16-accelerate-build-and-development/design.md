## Context

The development services currently export the same browser image three times. The build and
runtime also use different pnpm settings. The application imports every tab eagerly, while
registry publication runs two architectures on one machine.

## Goals / Non-Goals

Reduce startup, compilation and delivery latency. Preserve local assets, authorized navigation,
deterministic exports, existing host requirements and the complete validation matrix. No persistent
state changes or external browser services are needed.

## Decisions

1. Build from tracked dependency inputs with the same CI and store settings as Compose. Use Git
   hashes of their actual content to detect stale images. Keep app and toolbox volumes isolated.
   Only browser commands require browser binaries. Retain a forced build and explicit cache cleanup.
2. Use Turbopack by default and retain a webpack diagnostic path. Mount the Next cache only
   during build. Restrict image inputs so specification and gallery edits cannot invalidate builds.
3. Split the authenticated shell into tab chunks, including editor-only fonts. Keep global locale
   fonts and existing permission checks. Resolve export typography before drawing.
4. Build each platform on its own runner and exchange immutable digests. Only the dependent
   publication job may tag the joint index. Keep SBOM, provenance and anonymous release verification.

## Risks / Trade-offs

A failed or cancelled build must not start stale code or publish a partial tag. Validate missing
images, repeated startup, offline dependency reuse and explicit cleanup without touching external
storage. Exercise both compilers, hot reload, isolated migrations, browser diagnostics and both
gallery passes. Check both registry revisions after publication.

Restore the host compiler cache before Compose creates the development volume mount point.
This keeps extraction under the runner user without granting broader filesystem permissions.

Cold navigation can expose the selected tab before its deferred canvas mounts. Check the saved tab
and actual canvas instead of clicking the selected tab. Reserve the normal cold navigation window
for setup and a separate cleanup window even if setup fails. Keep interaction thresholds unchanged.
