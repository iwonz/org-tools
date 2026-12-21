import { execFileSync } from "node:child_process";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "./browser-test.js";

const base = "https://example.test/org-tools/";

test.beforeEach(async ({ page }, info) => {
  const output = info.outputPath("site");
  execFileSync(process.execPath, ["scripts/build-landing.mjs", output], {
    cwd: new URL("../../../", import.meta.url),
  });
  const files = await readdir(output);
  await page.route("**/*", (route) => {
    const url = route.request().url();
    const file = url.slice(base.length) || "index.html";
    if (!url.startsWith(base) || !files.includes(file)) return route.abort();
    return route.fulfill({ path: join(output, file) });
  });
  await page.goto(base);
});

test("@core @regression @landing explores the static product site at its project path", async ({
  page,
  context,
}) => {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your team, in one view.");
  await expect(page.getByRole("link", { name: "Org Tools", exact: true })).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("font-family", /Noto Sans/u);
  const active = page.locator('.features a[aria-current="true"]');
  await expect(active).toHaveText("Overview");
  await expect(page.locator(".count")).toHaveText("01 / 07");
  await page.getByRole("button", { name: "Previous image" }).click();
  await expect(page.locator(".count")).toHaveText("07 / 07");
  await expect(active).toHaveText("Data download");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".count")).toHaveText("01 / 07");
  const tour = page.getByRole("link", { name: "Take a tour" });
  await tour.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Visual editor");
  await dialog.getByRole("button", { name: "Zoom image" }).click();
  await expect(dialog.locator("[aria-pressed]")).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Next image" }).click();
  await expect(dialog).toHaveAccessibleName("Employee directory");
  await expect(dialog.locator("[aria-pressed]")).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Escape");
  await expect(tour).toBeFocused();
  await expect(active).toHaveText("Employees");
  const preview = page.locator("#preview");
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 840 });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const imageBox = await preview.boundingBox();
    const menuBox = await page.locator(".features").boundingBox();
    if (!menuBox || !imageBox) throw new Error("Missing product tour");
    if (width <= 768) expect(menuBox.y).toBeGreaterThanOrEqual(imageBox.y + imageBox.height);
    else expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(imageBox.x);
  }
  for (const link of await page.locator(".features a").all()) {
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "true");
    await expect(active).toHaveCount(1);
    const title = await link.getAttribute("data-title");
    await expect(preview).toHaveAccessibleName(`Expand ${title}`);
    await expect(preview).toHaveAttribute("href", base + (await link.getAttribute("href")));
    await preview.click();
    await expect(dialog).toHaveAccessibleName(title ?? "missing");
    await dialog.locator("img").evaluate(async (image) => {
      await (image as HTMLImageElement).decode();
    });
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(preview).toBeFocused();
  }
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
  await page.getByRole("link", { name: "Get started" }).click();
  await dialog.getByRole("button", { name: "Copy" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    await dialog.locator("pre").textContent(),
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test.describe("static fallback", () => {
  test.use({ javaScriptEnabled: false });
  test("@core @regression @landing links directly to setup and previews without scripts", async ({
    page,
  }) => {
    await expect(page.locator(".rail")).toBeHidden();
    await expect(page.getByRole("link", { name: "Get started" })).toHaveAttribute(
      "href",
      "https://github.com/iwonz/org-tools#quick-start",
    );
    await expect(page.locator("[data-tour]")).toHaveAttribute("href", /docs\/screenshots\.md$/u);
    await expect(page.locator('.features a[href$=".png"]')).toHaveCount(6);
    await expect(page.locator('.features a[href="overview.svg"]')).toHaveText("Overview");
    await expect(page.locator("#preview")).toHaveAttribute("href", "overview.svg");
  });
});
