import { createRequire } from "node:module";

import { expect, it } from "vitest";

const requireFromUi = createRequire(new URL("../apps/ui/package.json", import.meta.url));

it("installs the same React version for the UI and its DOM renderer", () => {
  const react = requireFromUi("react/package.json");
  const renderer = requireFromUi("react-dom/package.json");
  expect(renderer.version).toBe(react.version);
});

it("uses the same Tailwind compiler for UI styles and the PostCSS adapter", () => {
  const fromAdapter = createRequire(requireFromUi.resolve("@tailwindcss/postcss"));
  const compiler = "tailwindcss/package.json";
  expect(fromAdapter(compiler).version).toBe(requireFromUi(compiler).version);
});

it("shares focus and dismissal handlers across nested modal surfaces", () => {
  const dialog = requireFromUi.resolve("@radix-ui/react-dialog");
  const fromAlert = createRequire(requireFromUi.resolve("@radix-ui/react-alert-dialog"));
  expect(fromAlert.resolve("@radix-ui/react-dialog")).toBe(dialog);

  const surfaces = [
    dialog,
    requireFromUi.resolve("@radix-ui/react-popover"),
    requireFromUi.resolve("@radix-ui/react-select"),
  ].map((entry) => createRequire(entry));
  for (const handler of [
    "@radix-ui/react-focus-scope",
    "@radix-ui/react-focus-guards",
    "@radix-ui/react-dismissable-layer",
  ]) {
    expect(new Set(surfaces.map((resolveFrom) => resolveFrom.resolve(handler))).size).toBe(1);
  }
});
