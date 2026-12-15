## Context

The launcher creates a private host directory for PostgreSQL 18. Its entrypoint owns the nested
cluster after initialization, while the mount root belongs to the host user. On Linux the database
process needs search permission on the mount root to reach that cluster. CI also starts migration
dependencies during static checks. Browser traces show page loads blocked by on-demand compilation
when a fresh worker starts the development server.

## Goals / Non-Goals

Make generated storage usable on Linux, keep Fast independent of PostgreSQL, and run browser
assertions on the standalone production server. Keep existing deployments, credentials, application
behavior, development hot reload, regression coverage, and exact visual comparisons intact.

## Decisions

- Keep the enclosing host directory and cluster owner-only. Give the container traversal only on the
  new mount root. Probe TCP readiness so the temporary initialization socket cannot satisfy it.
- Use dependency-free toolbox runs for Fast and the registry audit. Run ordinary development startup
  and migration checks against freshly generated storage in dedicated runtime jobs.
- Share an isolated production runtime between the local validation wrapper and CI browser and gallery
  jobs. Build the checked-out source, wait for Compose health, then run the toolbox without restarting
  dependencies. Keep a separate database, backup directory and browser per CI runner. Clean up on
  success, failure, or interruption. No credentials or organization values enter evidence.
- Wait for the color format selector to restore focus before typing and pressing Enter. An open
  list can otherwise intercept the key and hide the opacity control from the accessibility tree.
- Use a consistent browser architecture for reference captures. Repaint complete tiles in Chromium
  to keep rotated canvas edges independent of earlier partial repaints. Check the gallery twice
  and retain the single-pass affected comparison against committed files.

## Risks / Trade-offs

Building the production runtime adds startup work. The image is reusable for inspection and avoids
per-page compilation during timed scenarios. A failed readiness check stops validation before any
browser mutation. Existing deployments retain operator-selected permissions.
