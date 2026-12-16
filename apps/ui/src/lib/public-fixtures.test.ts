import { glob, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { parseOrgToolsState } from "@/lib/org-file";

const syntheticWorkspaceUrl = new URL(
  "../../../../packages/screenshots/fixtures/synthetic-state.json",
  import.meta.url,
);

describe("public synthetic fixtures", () => {
  it("uses example.test for literal email addresses in public test data", async () => {
    const root = new URL("../../../../", import.meta.url);
    const sources = [
      "apps/ui/src/**/*.test.{ts,tsx}",
      "scripts/**/*.test.mjs",
      "scripts/generate-performance-fixture.mjs",
      "packages/screenshots/tests/**/*.ts",
      "packages/screenshots/fixtures/**/*.json",
    ];
    const violations: string[] = [];
    for await (const path of glob(sources, { cwd: fileURLToPath(root) })) {
      const source = await readFile(new URL(path, root), "utf8");
      const contacts = source.matchAll(
        /[\p{L}\d._+-]@([\p{L}\d-]+(?:\.[\p{L}\d-]+)*\.[\p{L}]{2,})/gu,
      );
      for (const [, domain] of contacts) {
        if (
          domain?.toLowerCase() !== "example.test" &&
          !domain?.toLowerCase().endsWith(".example.test")
        ) {
          violations.push(path);
          break;
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("keeps the screenshot workspace valid and deterministic", async () => {
    const source = await readFile(syntheticWorkspaceUrl, "utf8");
    const state = parseOrgToolsState(JSON.parse(source));

    expect(Object.keys(state).sort()).toEqual(["organization", "ui"]);
    expect(state).not.toHaveProperty("formatVersion");
    expect(state.organization.employees).toHaveLength(4);
    expect(
      state.organization.views.find((view) => view.kind === "system")?.structure.units,
    ).toHaveLength(2);
  });
});
