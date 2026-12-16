import { createRequire } from "node:module";

import { expect, it } from "vitest";

const requireFromUi = createRequire(new URL("../apps/ui/package.json", import.meta.url));

it("installs the same React version for the UI and its DOM renderer", () => {
  const react = requireFromUi("react/package.json");
  const renderer = requireFromUi("react-dom/package.json");
  expect(renderer.version).toBe(react.version);
});
