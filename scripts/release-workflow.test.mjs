import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

describe("release publication workflows", () => {
  it("selects a public builder explicitly for each Buildx step", async () => {
    for (const workflow of ["ci", "full-regression", "container"]) {
      const source = await readFile(`.github/workflows/${workflow}.yml`, "utf8");
      const builders = source.split("uses: docker/setup-buildx-action@").slice(1);
      expect(builders.length).toBeGreaterThan(0);
      for (const step of builders) {
        expect(step.split("\n      - ")[0]).toContain(
          "driver-opts: image=mirror.gcr.io/moby/buildkit:",
        );
      }
    }
  });

  it("builds on native runners and gates public tags on both digests", async () => {
    const source = await readFile(".github/workflows/container.yml", "utf8");
    const [build, publish] = source.split("\n  publish:\n");
    expect(build).not.toContain("setup-qemu");
    expect(build).toMatch(/arch: amd64\s+runner: ubuntu-latest/u);
    expect(build).toMatch(/arch: arm64\s+runner: ubuntu-24.04-arm/u);
    expect(build).toContain("push-by-digest=true");
    expect(build).toContain("sbom: generator=mirror.gcr.io/docker/buildkit-syft-scanner:");
    expect(build).toContain("provenance: mode=max");
    expect(publish).toContain("needs: [metadata, build]");
    expect(publish).toContain("for arch in amd64 arm64");
    expect(publish).toContain("imagetools create --metadata-file");
    expect(publish).toContain("subject-digest: ${{ steps.index.outputs.digest }}");
  });

  it("dispatches the existing container publisher for the exact released tag", async () => {
    const [containerSource, releaseSource] = await Promise.all([
      readFile(".github/workflows/container.yml", "utf8"),
      readFile(".github/workflows/release.yml", "utf8"),
    ]);

    expect(containerSource).toMatch(/on:\n {2}workflow_dispatch:\n {2}push:/u);
    expect(containerSource).toContain('tags: ["v*.*.*"]');

    expect(releaseSource).toContain("  actions: write");
    expect(releaseSource).toContain("  contents: write");
    expect(releaseSource).toContain("  pull-requests: write");
    expect(releaseSource).toMatch(
      /if: \$\{\{ steps\.release\.outputs\.release_created == 'true' \}\}/u,
    );
    expect(releaseSource).toMatch(/RELEASE_TAG: \$\{\{ steps\.release\.outputs\.tag_name \}\}/u);
    expect(releaseSource).toContain(
      'gh workflow run container.yml --repo "$GITHUB_REPOSITORY" --ref "${RELEASE_TAG}"',
    );
    expect(releaseSource).not.toMatch(/personal access token|RELEASE_PLEASE_TOKEN|PAT_TOKEN/iu);
  });
});
