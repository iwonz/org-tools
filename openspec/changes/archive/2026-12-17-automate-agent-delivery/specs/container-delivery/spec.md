## ADDED Requirements

### Requirement: Source releases and image packages identify the same revision
Stable delivery SHALL verify the GitHub Release and source tag against the release merge commit,
the root SemVer metadata and the published GHCR package. It MUST wait for successful tag publication
including the anonymous pull and verify both Linux platforms and their revision labels.

#### Scenario: Consistent publication
- **WHEN** a stable release is delivered
- **THEN** a published non-prerelease GitHub Release exposes source archives for the merge commit
- **AND** the full version, minor, major and latest image tags resolve to the same multi-platform index
  with matching amd64 and arm64 revision labels

#### Scenario: Incomplete publication
- **WHEN** a tag is stale, a platform is missing or a publisher fails
- **THEN** delivery fails with the affected step and leaves existing releases and tags intact
