import { describe, expect, it } from "vitest";

import {
  analyzeArchitecture,
  architectureZone,
  findArchitectureCycles,
  validateArchitectureEdges,
  validateOwnership,
} from "./check-architecture.mjs";

describe("architecture import graph", () => {
  it("counts imports through a directory index and re-exports in the production graph", () => {
    const { edges } = analyzeArchitecture();
    expect(edges).toContainEqual({
      from: "apps/ui/src/stores/org-editor-store.ts",
      to: "apps/ui/src/lib/modules/editor/index.ts",
    });
    expect(edges).toContainEqual({
      from: "apps/ui/src/server/modules/state/index.ts",
      to: "apps/ui/src/server/modules/state/events.ts",
    });
  });

  it("requires ownership even for an isolated source", () => {
    const path = "apps/ui/src/unclassified/new.ts";
    expect(validateOwnership([path])).toContain(path + ": unknown architecture layer");
    expect(validateOwnership([path])).toContain(path + ": missing module owner");
  });

  it("permits internal helpers only within their own module", () => {
    const from = "apps/ui/src/server/modules/access/index.ts";
    const to = "apps/ui/src/server/modules/audit/private.ts";
    expect(validateArchitectureEdges([{ from, to }])[0]).toContain("public index");
    expect(
      validateArchitectureEdges([
        { from, to: to.replace("private", "index") },
        { from: to.replace("private", "query"), to },
      ]),
    ).toEqual([]);
    expect(validateArchitectureEdges([{ from: "apps/ui/src/new/a.ts", to: from }])).toHaveLength(1);
  });

  it("classifies production layers", () => {
    expect(architectureZone("packages/types/index.ts")).toBe("types");
    expect(architectureZone("apps/ui/src/app/api/session/route.ts")).toBe("api");
    expect(architectureZone("apps/ui/src/components/button.tsx")).toBe("components");
  });

  it("accepts forward dependencies and rejects reverse or sibling layers", () => {
    expect(
      validateArchitectureEdges([
        { from: "apps/ui/src/components/card.tsx", to: "apps/ui/src/stores/org-store.ts" },
        { from: "apps/ui/src/server/service.ts", to: "apps/ui/src/lib/data.ts" },
        { from: "apps/ui/src/app/api/session/route.ts", to: "apps/ui/src/server/session.ts" },
      ]),
    ).toEqual([]);
    expect(
      validateArchitectureEdges([
        { from: "apps/ui/src/lib/data.ts", to: "apps/ui/src/stores/org-store.ts" },
        { from: "apps/ui/src/stores/org-store.ts", to: "apps/ui/src/server/service.ts" },
        { from: "apps/ui/src/components/card.tsx", to: "apps/ui/src/server/service.ts" },
      ]),
    ).toHaveLength(3);
  });

  it("reports complete direct and transitive cycles", () => {
    const files = ["apps/ui/src/lib/a.ts", "apps/ui/src/lib/b.ts", "apps/ui/src/lib/c.ts"];
    expect(
      findArchitectureCycles(files, [
        { from: files[0], to: files[1] },
        { from: files[1], to: files[2] },
        { from: files[2], to: files[0] },
      ]),
    ).toEqual([[files[0], files[1], files[2], files[0]]]);
  });
});
