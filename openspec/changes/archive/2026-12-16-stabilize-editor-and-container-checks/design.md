## Context

The session read for an account UI event may complete after a gesture has changed the document.
Reinstalling a saved projection for a UI-only update can discard local changes and undo history.
CI also resolves external Dockerfile, base, helper, builder and scanner images on parallel runners.

## Goals / Non-Goals

Preserve edits and cross-tab updates. Keep native publication, SBOM, provenance and existing
validation. No storage migrations, browser network integrations or changes to registry credentials.

## Decisions

1. Recheck controller, revision and write state after asynchronous reads. Apply current account
   preferences to existing stores when the document is unchanged. Continue to use the authorized
   projection for newer revisions. Keep write responses from rolling back unrelated state.
2. Reproduce the race by controlling response order in the browser. Verify visible, undoable
   and persisted arrows. Observe the actual command result for anchored arrows.
3. Use BuildKit's built-in frontend, official public base images and explicit builder and scanner
   sources. Keep secrets out of public pulls and publish a single index after both native builds.

## Risks / Trade-offs

External registries can still be unavailable. Fail the job on a missing input. Do not skip a
check, substitute an unverified runtime or publish partial output. Exercise clean Compose builds,
synchronization, gallery determinism and full regression before publishing.

Hosted runners can share rate limits. Pull the two Compose runtime dependencies one at a time.
Use immutable index digests across public sources, including the helper used by Linux cleanup.
Static validation and ordinary warm development do not incur an extra pull.
