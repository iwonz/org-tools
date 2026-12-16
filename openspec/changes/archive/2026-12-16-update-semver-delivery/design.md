## Context

Next.js and the screenshot package both use sharp. The frozen pnpm graph resolves semver 7.8.5,
which fails the existing audit. Release Please creates a tag using the repository token. Its
follow-up GitHub CLI invocation cannot infer a repository in a job with no checkout.

## Goals / Non-Goals

Resolve the patched 7.x dependency in every workspace and keep image dispatch tied to the release
repository and tag. Preserve the existing versioning scheme and all published artifacts.

## Decisions

- Refresh the shared semver resolution to 7.8.6. Use the pnpm lockfile and existing audit gate.
  No direct application dependency, browser requests, or runtime performance changes are needed.
- Pass GitHub's repository variable and the Release Please tag as quoted CLI arguments.
  The existing job token and release-created guard are sufficient. Exercise the workflow contract
  in a regression test and verify the graph with a frozen install and the registry audit.

## Risks / Trade-offs

A failed dispatch leaves the GitHub Release intact and reports a failed job. A maintainer can
dispatch the same workflow for the existing tag. Retrying must not move published tags or change
the release version. No organization state is involved.
