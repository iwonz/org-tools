import { execFileSync } from "node:child_process";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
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
  await expect(page.locator(".intro a, .intro button, header [data-install]")).toHaveCount(0);
  const preview = page.locator("#preview");
  await page.locator(".features a").nth(1).click();
  await preview.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Org chart editor");
  await dialog.getByRole("button", { name: "Zoom image" }).click();
  await expect(dialog.locator("[aria-pressed]")).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Next image" }).click();
  await expect(dialog).toHaveAccessibleName("Employees");
  await expect(dialog.locator("[aria-pressed]")).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Escape");
  await expect(preview).toBeFocused();
  await expect(active).toHaveText("Employees");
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
    const title = (await link.innerText()).trim();
    await expect(preview).toHaveAccessibleName(`Expand ${title}`);
    await expect(preview).toHaveAttribute("href", base + (await link.getAttribute("href")));
    await preview.click();
    await expect(dialog).toHaveAccessibleName(title);
    if ((await link.getAttribute("data-title")) === "overview") {
      await expect(dialog.locator(".diagram")).toBeVisible();
    } else {
      await dialog.locator("img").evaluate(async (image) => {
        await (image as HTMLImageElement).decode();
      });
    }
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(preview).toBeFocused();
  }
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
  await page.getByRole("link", { name: "Installation" }).click();
  await dialog.getByRole("button", { name: "Copy" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    await dialog.locator("pre").textContent(),
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("@core @regression @landing changes language and direction without losing the preview", async ({
  page,
}) => {
  const language = page.locator('[aria-controls="language"]');
  const html = page.locator("html");
  const preview = page.locator("#preview");
  await page.locator(".features a").nth(1).click();
  for (const locale of ["zh", "ru", "fr", "es", "en", "ar"]) {
    await language.click();
    const options = page.locator("#language .options button");
    await expect(options).toHaveCount(6);
    await page.locator(`#language button[value="${locale}"]`).click();
    await expect(language).toBeFocused();
    const labels = JSON.parse((await page.locator("#catalogs").textContent()) ?? "{}")[locale];
    await expect(html).toHaveAttribute("lang", locale);
    await expect(html).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
    await expect(page).toHaveTitle(`Org Tools — ${labels.pageTitle}`);
    await expect(page.locator("h1")).toContainText(labels.highlight);
    await expect(page.locator("#overview-art [data-text=leadership]")).toHaveText(
      labels.leadership,
    );
    await expect(preview).toHaveAttribute("href", `${base}demo-editor.png`);
    await expect(preview).toHaveAccessibleName(labels.expand.replace("{title}", labels.editor));
    await expect(page.locator(".features [aria-current]")).toHaveText(labels.editor);
    await expect(page.locator(".showcase [data-step='1']")).toHaveAccessibleName(labels.next);
    await page.setViewportSize({ width: 320, height: 820 });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.locator("[data-install]").click();
    await expect(page.getByRole("dialog")).toHaveAccessibleName(labels.setupTitle);
    await expect(page.locator("pre")).toHaveCSS("direction", "ltr");
    await expect(page.locator("#copy")).toHaveAccessibleName(labels.copyCommands);
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 1280, height: 850 });
  }
  await preview.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(preview).toHaveAttribute("href", `${base}demo-employees.png`);
  await page.reload();
  await expect(html).toHaveAttribute("lang", "ar");
  await expect(page.locator("#preview .diagram")).toBeVisible();
});

test("@core @regression @landing follows system appearance until an explicit choice is made", async ({
  page,
}) => {
  const change = async (choice: string) => {
    const trigger = page.locator('[aria-controls="theme"]');
    await trigger.click();
    await page.locator(`#theme button[value="${choice}"]`).click();
    await expect(trigger).toBeFocused();
  };
  const root = page.locator("html");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveClass(/dark/u);
  // Sample the rendered SVG instance. A hidden symbol can have the correct computed
  // colors even when its visible copies do not inherit them.
  async function boardBrightness() {
    const png = await page.locator("#preview .diagram").screenshot();
    const pixels = await sharp(png).resize(120, 62, { fit: "fill" }).greyscale().raw().toBuffer();
    const board = pixels.readUInt8(6 * 120 + 32);
    const card = pixels.readUInt8(6 * 120 + 72);
    expect(card).toBeGreaterThan(board);
    return board;
  }
  expect(await boardBrightness()).toBeLessThan(70);
  await change("light");
  await expect(root).not.toHaveClass(/dark/u);
  expect(await boardBrightness()).toBeGreaterThan(200);
  await page.reload();
  await expect(root).not.toHaveClass(/dark/u);
  await change("dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveClass(/dark/u);
  await change("system");
  await expect(root).not.toHaveClass(/dark/u);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveClass(/dark/u);
});

test.describe("browser defaults", () => {
  test.use({ locale: "ru-RU" });
  test("@core @regression @landing switches with browser storage disabled", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get: () => {
          throw new Error("Unavailable");
        },
      });
    });
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "ru");
    await page.locator('[aria-controls="language"]').click();
    await page.locator('#language button[value="es"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await page.locator('[aria-controls="theme"]').click();
    await page.locator('#theme button[value="dark"]').click();
    await expect(page.locator("html")).toHaveClass(/dark/u);
  });
});

test.describe("static fallback", () => {
  test.use({ javaScriptEnabled: false });
  test("@core @regression @landing links directly to setup and previews without scripts", async ({
    page,
  }) => {
    await expect(page.locator(".rail")).toBeHidden();
    await expect(page.getByRole("link", { name: "Installation" })).toHaveAttribute(
      "href",
      "https://github.com/iwonz/org-tools#quick-start",
    );
    await expect(page.locator(".settings")).toBeHidden();
    await expect(page.locator('.features a[href$=".png"]')).toHaveCount(6);
    await expect(page.locator('.features a[href="overview.svg"]')).toHaveText("Overview");
    await expect(page.locator("#preview")).toHaveAttribute("href", "overview.svg");
  });
});
