## Context

Release Please owns the root version, changelog, release PR, tag and GitHub Release. The Container
workflow publishes the GHCR package on main and on the exact tag. Agents currently stop early.

## Goals / Non-Goals

Make delivery repeatable from branch creation to verified publication. Preserve ordinary Docker
development, public identities and deployment privacy. Leave installation upgrades to operators.
Keep the private workspace out of npm.

## Decisions

- Use a repository CLI for maintainers with Git, Docker, Node and the authenticated GitHub CLI.
  This keeps write credentials off runners executing PR code and avoids a long-lived workflow token.
- Default to one OpenSpec change. Limit opt-out to editorial Markdown with a checked path list.
  A change of scope requires the full cycle. Keep planning and diff review with the agent.
- Validate the reviewed tree, integrate by fast-forward and rely on Release Please for SemVer.
  Use a release-producing conventional commit even for maintenance. Verify the bot, branch, base,
  version-only edits, changelog and exact successful runs before a head-locked merge.
- Check the merged revision, release sources and registry output. Keep the repository token
  dispatch and anonymous pull. Require a matching multi-platform index and immutable revision.

The release gate exercises a delayed session read. A tool change may save UI before drawing
finishes. Match the saved arrow selection before submitting a later preference so the test
cannot race a debounced local write.

## Risks / Trade-offs

Remote checks add latency. Bound polling and surface run links. Reject stale or unrelated changes,
competing pushes and failed workflows. Preserve work on interruption and resume from a known SHA.
GitHub and GHCR cannot be rolled back atomically. Report partial publication and repair forward.

## Migration Plan

Deliver the tooling through its own branch, validate locally and verify the first real release.
Revert tooling in a new change if necessary. Never rewrite published commits or tags.

## Open Questions

None.
