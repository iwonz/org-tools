import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { affectedModules, modules, ownerOf } from "./module-map.mjs";
import { branchCount, moduleContext } from "./module-tools.mjs";
import { ALL_BROWSER_TAGS, ALL_SCREENSHOT_MODULES } from "./validation-plan.mjs";

describe("module metadata", () => {
  it("resolves capability, feedback and unit-test references", () => {
    const tests = ["apps/ui/src", "scripts"]
      .flatMap((root) => readdirSync(root, { recursive: true }).map((file) => root + "/" + file))
      .filter((file) => file.includes(".test."));
    for (const [name, module] of Object.entries(modules)) {
      for (const spec of module.specs)
        expect(existsSync("openspec/specs/" + spec + "/spec.md"), spec).toBe(true);
      for (const tag of module.tags) expect(ALL_BROWSER_TAGS).toContain(tag);
      for (const frame of module.screenshots) expect(ALL_SCREENSHOT_MODULES).toContain(frame);
      for (const key of module.dependsOn ?? []) expect(Object.hasOwn(modules, key)).toBe(true);
      for (const filter of module.tests)
        expect(
          tests.some((file) => file.includes(filter)),
          name + ": " + filter,
        ).toBe(true);
    }
  });

  it("keeps focused evidence for extracted helpers", () => {
    const placement = "apps/ui/src/lib/modules/editor/placement.ts";
    expect(ownerOf(placement)).toBe("editor");
    expect(affectedModules("editor", placement)).toContain("state");
    expect(ownerOf("apps/ui/src/lib/modules/state/canvas-document.ts")).toBe("state");
    expect(ownerOf("apps/ui/src/server/modules/backup/validation.ts")).toBe("backup");
    expect(modules.backup.tests).toContain("modules/backup/");
  });

  it("returns owned paths and dependent consumers without accepting arbitrary filters", () => {
    const toolbar = "apps/ui/src/components/org-view-toolbar.tsx";
    expect(ownerOf(toolbar)).toBe("views");
    expect(affectedModules("views")).toContain("editor");
    const context = moduleContext("views", [toolbar, "apps/ui/src/components/audit-log.tsx"]);
    expect(context).toContain(toolbar);
    expect(context).not.toContain("audit-log");
    expect(() => moduleContext("constructor", [])).toThrow("Unknown module");
  });

  it("reports structural decisions rather than tokens inside strings", () => {
    expect(branchCount("a.ts", 'if (ok) log("if"); else log(ok ? 1 : 2);')).toBe(2);
  });
});
