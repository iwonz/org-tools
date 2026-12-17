## Context

The shell launcher owns credentials, image reuse and isolated validation. A separate host CLI
handles upstream delivery. The current developer instructions expose many workspace scripts.

## Goals / Non-Goals

Give contributors one discoverable set of commands. Preserve existing lower-level entry points,
storage boundaries and release controls. Replacing workspace dependency management is outside scope.

## Decisions

Use an optional root justfile. Keep environment parsing, runtime setup and cleanup in the existing
launcher to avoid duplicating sensitive logic. Forward arguments as quoted shell parameters.
Keep static commands independent of services. Use the validation runtime for browser and gallery
work. Let maintainers invoke the existing delivery CLI on the host without sharing its credentials.

Exercise just in the static CI job with a pinned installer and version. Test dispatch against a
recording launcher and keep the other jobs exercising the underlying Docker and Git paths.

## Risks / Trade-offs

A misrouted browser test could reset development state. Test isolation, argument boundaries and
failure propagation. The command list must work before environment initialization. Keep existing
workflows usable without a host JavaScript toolchain.

## Migration Plan

Publish recipes and reference material together. Reverting the interface leaves the existing
launcher, CI validation profiles and workspace scripts available.

## Open Questions

None.
