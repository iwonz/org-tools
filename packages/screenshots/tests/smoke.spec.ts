import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import type {
  AuditPage,
  EmployeeImportCommand,
  OrgToolsState,
  SessionBootstrap,
} from "@org-tools/types";
import type { Locator, Page } from "@playwright/test";
import sharp from "sharp";
import arMessages from "../../../apps/ui/messages/ar.json" with { type: "json" };
import ruMessages from "../../../apps/ui/messages/ru.json" with { type: "json" };
import { expect, test } from "./browser-test.js";
import { exerciseCanvasToolsAndViewExport } from "./canvas-tools-workflow.js";
import { exerciseLargeEditorPerformance } from "./editor-performance-workflow.js";
import { exerciseEmptyUnitContainment } from "./empty-unit-containment-workflow.js";
import {
  applyColorPickerDraft,
  createDistributionStateFile,
  expectLocalRequestsOnly,
  mutationHeaders,
  openAdministration,
  openBlankState,
  productTabs,
  replaceStateFromFile,
  replaceWithSyntheticState,
  resetServerState,
  syntheticStatePath,
} from "./helpers.js";
import {
  exercisePointerTagSorting,
  exerciseRefinedEditor,
  exportState,
} from "./refined-editor-workflow.js";
import { exerciseStaffingSlots } from "./staffing-slot-workflow.js";
import { exerciseTagGrouping } from "./tag-grouping-workflow.js";
import { exerciseUsedColorsAndToolIcons } from "./used-colors-workflow.js";
import { exerciseViewSettings } from "./view-settings-workflow.js";

test("@regression @employees reviews JSON employee import, saves only selected rows and audits updates", async ({
  page,
}) => {
  await openBlankState(page);
  const session = async () =>
    (await (await page.request.get("/api/session")).json()) as SessionBootstrap;
  const before = await session();
  const mail = "alex@example.test";
  const first = { first_name: "Alex", mail, phone: "+1 202 555-0110", extra: "ignored" };
  const open = async () => {
    await page.getByRole("tab", { name: "Employees", exact: true }).click();
    await page.locator('[data-demo-id="employee-import-button"]').click();
  };
  const dialog = page.locator('[data-demo-id="employee-import-dialog"]');
  const button = (name: string) => dialog.getByRole("button", { name, exact: true });
  const row = (i: number) => dialog.locator(`[data-row="${i}"]`);
  await open();
  const paste = dialog.getByLabel("Paste JSON");
  await paste.fill(
    JSON.stringify(Array.from({ length: 26 }, (_, i) => ({ firstName: `Person ${i}` }))),
  );
  await button("Preview").click();
  await button("Deselect all").click();
  await button("Next").click();
  await expect(row(26).getByRole("checkbox")).not.toBeChecked();
  await button("Select all").click();
  await expect(button("Import selected (26)")).toBeEnabled();
  await button("Cancel").click();
  await expect(page.locator('[data-demo-id="employee-import-button"]')).toBeFocused();
  await open();
  await expect(paste).toHaveValue("");
  await paste.fill("{}");
  await button("Preview").click();
  await expect(dialog.getByRole("alert")).toContainText("JSON array");
  await dialog
    .getByLabel("Paste JSON")
    .fill(
      JSON.stringify([
        first,
        { ...first, first_name: "Alexis", mail: mail.toUpperCase() },
        { first_name: "Noa" },
        { first_name: "Leo", mail: "invalid" },
      ]),
    );
  await button("Preview").click();
  await dialog
    .getByRole("combobox", { name: "JSON key for Email" })
    .selectOption({ label: "mail" });
  await expect(row(1)).toContainText("Will create");
  await expect(row(2)).toContainText("Matches row 1");
  await expect(row(4)).toContainText("Invalid email");
  await button("Deselect all").click();
  await expect(button("Import selected (0)")).toBeDisabled();
  await button("Select all").click();
  await expect(button("Import selected (2)")).toBeEnabled();
  await row(3).getByRole("checkbox").uncheck();
  await expect(row(3)).toContainText("Excluded");
  const request = page.waitForRequest(
    (req) => req.url().endsWith("/api/commands") && req.postDataJSON().type === "employee.import",
  );
  await button("Import selected (1)").click();
  const command = (await request).postDataJSON() as EmployeeImportCommand;
  expect(command.rows).toEqual([{ firstName: "Alex", email: mail, phone: first.phone }]);
  await expect(dialog).toContainText("Created 1 · Updated 0");
  const created = await session();
  const employee = created.projection.employees.find((e) => e.email === mail);
  expect(employee?.id).toBeTruthy();
  expect(created.projection.employees.length).toBe(before.projection.employees.length + 1);
  const headers = mutationHeaders(created.csrfToken);
  expect((await page.request.post("/api/commands", { headers, data: command })).status()).toBe(409);
  const rejected = await page.request.post("/api/commands", {
    headers,
    data: {
      ...command,
      expectedOrganizationRevision: created.organizationRevision,
      expectedSecurityRevision: created.securityRevision,
      rows: [{ firstName: "Noa" }, { firstName: "Leo", email: "invalid" }],
    },
  });
  expect(rejected.status()).toBe(400);
  expect((await session()).organizationRevision).toBe(created.organizationRevision);
  await page.reload();
  await open();
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "records.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify([{ firstName: "Alexis", email: mail }, { firstName: "Noa" }]),
    ),
  });
  await expect(row(1)).toContainText("Already in directory");
  await dialog.getByRole("checkbox", { name: "Update existing employees" }).check();
  await expect(row(1)).toContainText("Will update");
  await expect(row(1).getByText("Alex", { exact: true }).last()).toBeVisible();
  await expect(row(1).getByText("Alexis", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await button("Import selected (2)").click();
  await expect(dialog).toContainText("Created 1 · Updated 1");
  const after = await session();
  expect(after.projection.employees.length).toBe(before.projection.employees.length + 2);
  expect(after.projection.employees.find((e) => e.id === employee?.id)).toMatchObject({
    firstName: "Alexis",
    email: mail,
    phone: first.phone,
  });
  for (const action of ["employee.create", "employee.update"]) {
    const response = await page.request.get(`/api/admin?section=audit&action=${action}`);
    expect(((await response.json()) as AuditPage).events[0]).toMatchObject({
      action,
      result: "succeeded",
      actorAccountId: after.account.id,
    });
  }
});

test("@regression @employees builds JSON employee import rules from mapped custom fields", async ({
  page,
}) => {
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Employees", exact: true }).click();
  await page.locator('[data-demo-id="employee-import-button"]').click();
  const dialog = page.locator('[data-demo-id="employee-import-dialog"]');
  const select = (name: string) => dialog.getByRole("combobox", { name, exact: true });
  const row = (n: number) => dialog.locator(`[data-row="${n}"]`);
  await dialog.getByLabel("Paste JSON").fill(
    JSON.stringify([
      {
        firstName: "Ava",
        lastName: "Stone",
        phone: "+1-202-555-0101",
        division: "Product",
        employment_level: "Middle",
      },
      {
        firstName: "Emery",
        email: "riley.chen@example.test",
        phone: "+1-202-555-0111",
        division: "Design",
      },
      { firstName: "Harper", lastName: "Pine", username: "harper", division: "Product" },
      { firstName: "Hayden", username: "HARPER", division: "Design" },
    ]),
  );
  await dialog.getByRole("button", { name: "Preview", exact: true }).click();
  const list = dialog.locator('[data-demo-id="import-fields"]');
  await expect(list.getByRole("combobox")).toHaveCount(10);
  await dialog.getByRole("button", { name: /Custom fields/ }).click();
  await expect(list.getByRole("combobox")).toHaveCount(2);
  await expect(list).toContainText("Directory key");
  await expect(list).toContainText("Calculated automatically");
  await expect(select("JSON key for Employment level").locator("option:checked")).toHaveText(
    "employment_level",
  );
  await select("JSON key for Department").selectOption({ label: "division" });
  await expect(
    select("JSON key for Employment level").locator("option", { hasText: "division" }),
  ).toBeDisabled();
  await dialog.getByRole("button", { name: "Custom rule", exact: true }).click();
  await expect(select("Group 1, field 1")).toHaveValue("email");
  await select("Add OR group").selectOption({ label: "Phone" });
  await dialog.getByRole("button", { name: "Remove Phone" }).click();
  await expect(select("Group 2, field 1")).toHaveCount(0);
  await select("Match preset").selectOption("phone");
  await expect(row(1)).toContainText("Already in directory");
  await expect(row(2)).toContainText("Email belongs to a card outside this rule.");
  await expect(row(3)).toContainText("No complete match group");
  await select("Add AND field to group 1").selectOption({ label: "Department" });
  await select("Add OR group").selectOption({ label: "Username" });
  await expect(select("Match preset")).toHaveValue("custom");
  await dialog.getByRole("checkbox", { name: "Update existing employees" }).check();
  await expect(row(1)).toContainText("Matched by Phone AND Department");
  await expect(row(1)).toContainText("Senior");
  await expect(row(1)).toContainText("Middle");
  await expect(row(2).getByRole("checkbox")).toBeDisabled();
  await expect(row(3)).toContainText("Will create");
  await expect(row(4)).toContainText("Matches row 3");
  await page.setViewportSize({ width: 390, height: 844 });
  await dialog.locator('[data-demo-id="import-match-groups"]').scrollIntoViewIfNeeded();
  expect(
    await dialog.evaluate((el) =>
      Array.from(el.querySelectorAll("section")).every(
        (section) => section.scrollWidth <= section.clientWidth + 1,
      ),
    ),
  ).toBe(true);
  await dialog.getByRole("button", { name: "Import selected (2)" }).click();
  await expect(dialog).toContainText("Created 1 · Updated 1");
  const after = (await (await page.request.get("/api/session")).json()) as SessionBootstrap;
  const people = after.projection.employees;
  expect(people.find((person) => person.email === "avery.stone@example.test")?.firstName).toBe(
    "Ava",
  );
  expect(people.find((person) => person.email === "riley.chen@example.test")?.firstName).toBe(
    "Riley",
  );
  expect(people.find((person) => person.username === "harper")?.customFieldValues).toMatchObject({
    "80000000-0000-4000-8000-000000000001": "Product",
  });
});

test("@regression @employees reviews localized JSON employee import", async ({ page }) => {
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await selectDialogRadio(page, "language-toggle", "language-dialog", "ru");
  await page.locator('[data-demo-id="tab-employees"]').click();
  await page.locator('[data-demo-id="employee-import-button"]').click();
  const dialog = page.locator('[data-demo-id="employee-import-dialog"]');
  await dialog.locator("textarea").fill(
    JSON.stringify([
      {
        firstName: "Ava",
        lastName: "Stone",
        phone: "+1-202-555-0101",
        department: "Product",
        employmentLevel: "Middle",
      },
      {
        firstName: "Sam",
        lastName: "Pine",
        username: "sam",
        department: "Operations",
        employmentLevel: "Senior",
      },
      { firstName: "Lee", username: "sam", department: "Product" },
    ]),
  );
  const t = ruMessages.Ui;
  await dialog.getByRole("button", { name: t.Preview, exact: true }).click();
  await dialog.getByRole("button", { name: new RegExp(t["Custom fields"]) }).click();
  await dialog.getByLabel(t["Match preset"]).selectOption("phone");
  await dialog
    .getByLabel(t["Add AND field to group {group}"].replace("{group}", "1"))
    .selectOption({ label: "Department" });
  await dialog.getByLabel(t["Add OR group"]).selectOption("username");
  await dialog.getByRole("checkbox", { name: t["Update existing employees"] }).check();
  await expect(dialog.locator('[data-row="1"]')).toContainText(t["Will update"]);
  await expect(dialog.locator('[data-row="3"]')).toContainText(t.Skipped);
});

test("@regression @employees @units persists global Tag order and Unit grouping with scrollable presets", async ({
  page,
}) => {
  await openBlankState(page);
  const { groupedOrder } = await exerciseTagGrouping(page);
  await page.reload();
  await page.getByRole("tab", { name: "Editor", exact: true }).click();
  await expect
    .poll(() =>
      page
        .locator('fieldset[aria-label="Canvas Unit Product"] [data-org-editor-employee-id]')
        .evaluateAll((rows) => rows.map((row) => row.getAttribute("data-org-editor-employee-id"))),
    )
    .toEqual(groupedOrder);
});

test("@core @regression @editor @output edits durable canvas tools and exports the complete View PNG", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(
    page.locator('[data-demo-id="login-form"], [data-demo-id="setup-form"]'),
  ).toBeVisible();
  const editorFontDeclared = () =>
    page.evaluate(() => Array.from(document.fonts).some((font) => font.family.includes("Lobster")));
  expect(await editorFontDeclared()).toBe(false);
  await openBlankState(page);
  await page.getByRole("tab", { name: "Editor", exact: true }).click();
  await expect(page.locator('[data-demo-id="org-editor-canvas-tools"]')).toBeVisible();
  await expect.poll(editorFontDeclared).toBe(true);
  expect(
    await page.evaluate(async () => (await document.fonts.load('16px "Lobster"', "Editor")).length),
  ).toBeGreaterThan(0);
  await expect(page.locator('[data-demo-id="org-editor-actions"]')).toBeVisible();
  await expect(page.locator('[data-demo-id="org-editor-view-image-export-action"]')).toBeVisible();
  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Editor", exact: true }).click();
  await exerciseCanvasToolsAndViewExport(page);
});

test("@regression @editor reuses colors from every View and renders refined Editor tool icons", async ({
  page,
}) => {
  await openBlankState(page);
  await exerciseUsedColorsAndToolIcons(page);
});

test("@regression @performance @editor keeps the 20,000-Employee and 4,000-Unit Editor workload bounded", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await exerciseLargeEditorPerformance(page);
});

test("@core @regression @editor @units manages View-local Staffing Slots", async ({ page }) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Editor", exact: true }).click();
  await exerciseStaffingSlots(page);
  await assertLocalRequests();
});

test("@regression @editor @units contains empty Unit actions inside shared DOM and PNG geometry", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await exerciseEmptyUnitContainment(page);
  await assertLocalRequests();
});

const LONG_EXPORT_TAG = "Strategic Customer Experience Operations Enablement";
const MULTILINGUAL_LONG_TAGS = [
  "\u041e\u0447\u0435\u043d\u044c \u0434\u043b\u0438\u043d\u043d\u043e\u0435 \u043d\u0430\u0437\u0432\u0430\u043d\u0438\u0435 \u043a\u0438\u0440\u0438\u043b\u043b\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e \u0442\u0435\u0433\u0430",
  "\u0627\u0633\u0645 \u0639\u0644\u0627\u0645\u0629 \u0639\u0631\u0628\u064a\u0629 \u0637\u0648\u064a\u0644 \u0644\u0644\u063a\u0627\u064a\u0629",
  "\u975e\u5e38\u306b\u9577\u3044\u30c1\u30fc\u30e0\u30bf\u30b0\u540d",
  "Platform \ud83d\ude80\ud83e\uddd1\ud83c\udffd\u200d\ud83d\udcbb reliability",
] as const;

const createTestEmployeeId = (fields: {
  email: string | null;
  firstName: string;
  lastName: string;
}) => {
  const hash = createHash("sha256")
    .update(
      [fields.firstName, fields.lastName, fields.email]
        .map((value) => (value ?? "").normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase())
        .join("\u001f"),
    )
    .digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};

async function expectNoHorizontalRule(locator: Locator) {
  expect(
    await locator.evaluate((element) => ({
      bottom: window.getComputedStyle(element).borderBottomWidth,
      top: window.getComputedStyle(element).borderTopWidth,
    })),
  ).toEqual({ bottom: "0px", top: "0px" });
}

async function getBackgroundColor(locator: Locator) {
  return locator.evaluate((element) => window.getComputedStyle(element).backgroundColor);
}

const normalizeCssToken = (value: string) =>
  value
    .replace(/(-?\d+(?:\.\d+)?)%/gu, (_match, number: string) =>
      String(Number((Number(number) / 100).toFixed(8))),
    )
    .replace(
      /(^|[\s(])\.(\d+)/gu,
      (_match, prefix: string, decimals: string) => `${prefix}0.${decimals}`,
    );

async function expectFilledTagSurface(locator: Locator) {
  await expect(locator).toBeVisible();
  const presentation = await locator.evaluate((element) => {
    const style = window.getComputedStyle(element);
    return {
      background: style.backgroundColor,
      color: style.color,
      emptyRoundMarkers: [...element.children].filter((child) => {
        if (!(child instanceof HTMLElement) || child.textContent?.trim()) return false;
        const childStyle = window.getComputedStyle(child);
        return childStyle.borderRadius === "9999px" && child.getBoundingClientRect().width <= 12;
      }).length,
    };
  });
  expect(presentation.background).not.toBe("rgba(0, 0, 0, 0)");
  expect(presentation.color).not.toBe(presentation.background);
  expect(presentation.emptyRoundMarkers).toBe(0);
}

async function getBackgroundPresentation(locator: Locator) {
  return locator.evaluate((element) => {
    const style = window.getComputedStyle(element);
    const background = style.backgroundColor;
    const slashAlpha = /\/\s*([\d.]+)(%)?\s*\)$/.exec(background);
    const commaAlpha = /rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/.exec(background);
    const alpha = slashAlpha
      ? Number(slashAlpha[1]) / (slashAlpha[2] ? 100 : 1)
      : commaAlpha
        ? Number(commaAlpha[1])
        : background === "rgba(0, 0, 0, 0)"
          ? 0
          : 1;
    return { alpha, background, opacity: style.opacity };
  });
}

async function expectTransparentBackground(locator: Locator) {
  expect(await getBackgroundColor(locator)).toBe("rgba(0, 0, 0, 0)");
}

async function expectIconBeforeText(locator: Locator) {
  const positions = await locator.evaluate((element) => {
    const label = element.querySelector("span");
    const icon = element.querySelector("svg");
    if (!(label instanceof HTMLElement) || !(icon instanceof SVGElement)) {
      throw new Error("Expected an SVG icon followed by a text label.");
    }
    return {
      iconRight: icon.getBoundingClientRect().right,
      labelDisplay: window.getComputedStyle(label).display,
      labelLeft: label.getBoundingClientRect().left,
    };
  });

  expect(positions.labelDisplay).not.toBe("none");
  expect(positions.iconRight).toBeLessThanOrEqual(positions.labelLeft);
}

async function expectTextBeforeTrailingIcon(locator: Locator) {
  const positions = await locator.evaluate((element) => {
    const label = element.querySelector("span");
    const icon = element.querySelector("svg");
    if (!(label instanceof HTMLElement) || !(icon instanceof SVGElement)) {
      throw new Error("Expected a text label followed by a trailing SVG affordance.");
    }
    return {
      iconLeft: icon.getBoundingClientRect().left,
      labelRight: label.getBoundingClientRect().right,
    };
  });

  expect(positions.iconLeft).toBeGreaterThanOrEqual(positions.labelRight);
}

async function createLongRosterState(): Promise<OrgToolsState> {
  const state = JSON.parse(await readFile(syntheticStatePath, "utf8")) as OrgToolsState;
  const systemView = state.organization.views.find((view) => view.kind === "system");
  const product = systemView?.structure.units.find((unit) => unit.name === "Product");
  const platform = systemView?.structure.units.find((unit) => unit.name === "Platform");
  const avatar = state.organization.employees[0]?.avatarBase64Url ?? null;
  if (!product || !platform) throw new Error("Synthetic hierarchy is unavailable.");
  const longTagId = "90000000-0000-4000-8000-000000000099";
  const clientTagId = "90000000-0000-4000-8000-000000000098";
  const platformTagId = "90000000-0000-4000-8000-000000000097";
  state.organization.tags.push(
    { color: "rose", id: longTagId, label: LONG_EXPORT_TAG },
    { color: null, id: clientTagId, label: "Client Applications" },
    { color: null, id: platformTagId, label: "Platform" },
    ...MULTILINGUAL_LONG_TAGS.map((label, index) => ({
      color: (["blue", "teal", "amber", "green"] as const)[index] ?? null,
      id: `90000000-0000-4000-8000-${String(90 + index).padStart(12, "0")}`,
      label,
    })),
  );
  const tagIdByLabel = new Map(state.organization.tags.map((tag) => [tag.label, tag.id]));

  const addedEmployees = Array.from({ length: 10 }, (_, index) => {
    const suffix = String(index + 1).padStart(2, "0");
    const email = `synthetic.person.${suffix}@example.test`;
    const firstName = "Synthetic";
    const lastName = `Person ${suffix}`;
    return {
      avatarBase64Url: index % 3 === 0 ? avatar : null,
      birthday: null,
      createdAt: "2026-01-15T12:00:00.000Z",
      customFieldValues: {},
      email,
      firstName,
      gender: "unspecified" as const,
      id: createTestEmployeeId({ email, firstName, lastName }),
      lastName,
      phone: `+1-202-555-01${String(10 + index).padStart(2, "0")}`,
      profileUrl: null,
      tags: [
        ...(index === 0 ? [{ date: "2026-09-01", tagId: longTagId }] : []),
        ...(index === 0
          ? MULTILINGUAL_LONG_TAGS.map((label) => ({
              date: null,
              tagId: tagIdByLabel.get(label) as string,
            }))
          : []),
        { date: null, tagId: index % 2 === 0 ? clientTagId : platformTagId },
        { date: null, tagId: tagIdByLabel.get("Accessibility") as string },
        { date: null, tagId: tagIdByLabel.get("Engineering") as string },
        { date: null, tagId: tagIdByLabel.get("Remote") as string },
      ],
      updatedAt: "2026-01-15T12:00:00.000Z",
      username: `synthetic.person.${suffix}`,
    };
  });

  state.organization.employees.push(...addedEmployees);
  product.employeeIds.push(...addedEmployees.map((employee) => employee.id));
  product.employeePositions.push(
    ...addedEmployees.map((employee) => ({
      employeeId: employee.id,
      position: "Software Engineer",
    })),
  );
  platform.bossEmployeeId = null;
  platform.employeeIds = [];
  platform.employeePositions = [];
  platform.liveFilter = {
    birthday: null,
    customFields: [],
    includeWithoutTags: false,
    includeWithoutUnits: false,
    query: "",
    selectedGenders: [],
    selectedPositions: [],
    selectedTags: [],
    selectedUnitIds: [product.id],
  };
  platform.y = 960;
  return state;
}

async function expectStableHoverGeometry(locator: Locator) {
  const getGeometry = () =>
    locator.evaluate((element) => {
      const itemBox = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);

      return {
        children: [...element.children].map((child) => {
          const childBox = child.getBoundingClientRect();
          return {
            left: childBox.left - itemBox.left,
            top: childBox.top - itemBox.top,
          };
        }),
        height: itemBox.height,
        transform: style.transform,
        translate: style.translate,
        width: itemBox.width,
      };
    });
  const before = await getGeometry();
  await locator.hover();
  const after = await getGeometry();

  expect(after).toEqual(before);
  expect(after.transform).toBe("none");
  expect(after.translate).toBe("none");
}

async function expectStablePressedGeometry(locator: Locator) {
  const getGeometry = () =>
    locator.evaluate((element) => {
      const itemBox = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);

      return {
        children: [...element.children].map((child) => {
          const childBox = child.getBoundingClientRect();
          return {
            left: childBox.left - itemBox.left,
            top: childBox.top - itemBox.top,
          };
        }),
        height: itemBox.height,
        left: itemBox.left,
        top: itemBox.top,
        transform: style.transform,
        translate: style.translate,
        width: itemBox.width,
      };
    });

  await locator.hover();
  const before = await getGeometry();
  const page = locator.page();
  await page.mouse.down();
  const pressed = await getGeometry();
  await page.mouse.move(1, 1);
  await page.mouse.up();

  expect(pressed).toEqual(before);
  expect(pressed.transform).toBe("none");
  expect(pressed.translate).toBe("none");
}

async function selectDialogRadio(
  page: Page,
  triggerId: "language-toggle" | "theme-toggle",
  dialogId: "language-dialog" | "theme-dialog",
  value: string,
) {
  await page.locator(`[data-demo-id="${triggerId}"]`).click();
  const dialog = page.locator(`[data-demo-id="${dialogId}"]`);
  await expect(dialog).toBeVisible();
  await dialog.locator(`label:has(input[type="radio"][value="${value}"])`).click();
  await expect(dialog).toBeHidden();
}

test("@regression @state shows one centered icon-only loader while loading initial state", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  const path = await resetServerState(page);
  await page.addInitScript(() => window.localStorage.setItem("org-tools-locale", "en"));

  let releaseStateRequest = () => {};
  const stateRequestGate = new Promise<void>((resolve) => {
    releaseStateRequest = resolve;
  });
  await page.route("**/api/session", async (route) => {
    if (route.request().method() === "GET") await stateRequestGate;
    await route.continue();
  });

  await page.goto(path, { waitUntil: "domcontentloaded" });
  const loadingSurface = page.locator('[data-demo-id="state-loading"]');
  const loadingStatus = loadingSurface.getByRole("status");
  const indicator = page.locator('[data-demo-id="state-loading-indicator"]');

  try {
    await expect(loadingSurface).toBeVisible();
    await expect(loadingSurface).toHaveAttribute("aria-busy", "true");
    await expect(loadingStatus).toHaveAccessibleName("Loading");
    await expect(loadingStatus).toHaveText("");
    await expect(indicator).toHaveCount(1);

    const presentation = await loadingStatus.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const ring = element.firstElementChild;
      if (!(ring instanceof SVGElement)) throw new Error("Startup loading indicator is missing.");
      const ringStyle = window.getComputedStyle(ring);
      return {
        boxCenterX: box.left + box.width / 2,
        boxCenterY: box.top + box.height / 2,
        boxShadow: ringStyle.boxShadow,
        childElements: [...ring.children].map((child) => child.tagName.toLowerCase()),
        color: ringStyle.color,
        height: box.height,
        tagName: ring.tagName.toLowerCase(),
        viewportCenterX: window.innerWidth / 2,
        viewportCenterY: window.innerHeight / 2,
        width: box.width,
      };
    });
    expect(presentation).toMatchObject({
      boxShadow: "none",
      childElements: ["path"],
      height: 32,
      tagName: "svg",
      width: 32,
    });
    expect(presentation.color).not.toBe("rgba(0, 0, 0, 0)");
    expect(presentation.boxCenterX).toBeCloseTo(presentation.viewportCenterX, 1);
    expect(presentation.boxCenterY).toBeCloseTo(presentation.viewportCenterY, 1);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(indicator).toHaveCSS("animation-name", "none");
  } finally {
    releaseStateRequest();
  }

  await expect(loadingSurface).toHaveCount(0);
  await expect(page.locator('[data-demo-id="app-shell"]')).toBeVisible();
  await assertLocalRequests();
});

test("@regression @localization registers responsive workflow actions in the shared header", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  const header = page.locator('[data-demo-id="app-header"]');
  const actionSlot = page.locator('[data-demo-id="context-header-action-slot"]');

  await page.getByRole("tab", { name: "Units", exact: true }).click();
  const addUnit = page.locator('[data-demo-id="unit-create-root-button"]');
  await expect(addUnit).toHaveCount(1);
  await expectContainedBy(header, addUnit);
  await expectIconBeforeText(addUnit);
  await expect(
    page.locator('[data-demo-id="units-tab-content"] [data-demo-id="unit-create-root-button"]'),
  ).toHaveCount(0);
  await addUnit.click();
  const unitDialog = page.getByRole("dialog", { name: "Add Unit" });
  await expect(unitDialog).toBeVisible();
  await unitDialog.getByRole("button", { name: "Cancel", exact: true }).click();

  await page.locator('[data-demo-id="tab-employees"]').click();
  const addEmployee = page.locator('[data-demo-id="employee-create-button"]');
  await expect(addEmployee).toHaveCount(1);
  await expectContainedBy(header, addEmployee);
  await expectIconBeforeText(addEmployee);
  const importEmployees = page.locator('[data-demo-id="employee-import-button"]');
  await expectIconBeforeText(importEmployees);
  await page.setViewportSize({ width: 760, height: 720 });
  await expect(importEmployees.locator("span")).toBeHidden();
  await expect(importEmployees).toHaveAccessibleName("Import JSON");
  await expectContainedBy(header, addEmployee);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(
    page.locator('[data-demo-id="employees-tab-content"] [data-demo-id="employee-create-button"]'),
  ).toHaveCount(0);

  await page.getByRole("tab", { name: "Download", exact: true }).click();
  const sourcePanel = page.locator('[data-demo-id="export-source-panel"]');
  const selectedPanel = page.locator('[data-demo-id="export-selected-panel"]');
  const initialDesktopBoxes = await Promise.all([
    sourcePanel.boundingBox(),
    selectedPanel.boundingBox(),
  ]);
  expect(initialDesktopBoxes[0]?.width).toBeCloseTo(initialDesktopBoxes[1]?.width ?? 0, 0);
  const continueButton = page.locator('[data-demo-id="export-continue-button"]');
  await expect(continueButton).toBeDisabled();
  await expectContainedBy(header, continueButton);
  await expectTextBeforeTrailingIcon(continueButton);
  await page
    .getByRole("button", { name: "Add Unit Employees to download", exact: true })
    .first()
    .click();
  await expect(continueButton).toBeEnabled();
  const sourceSearch = page.locator('[data-demo-id="export-unit-search"]');
  const selectedSearch = page.locator('[data-demo-id="export-selected-search"]');
  await expect(selectedSearch).toBeVisible();
  expect((await sourceSearch.boundingBox())?.y).toBeCloseTo(
    (await selectedSearch.boundingBox())?.y ?? 0,
    0,
  );
  const beforeSourceSwitch = await sourcePanel.boundingBox();
  await page.locator('[data-demo-id="export-source-tab-employees"]').click();
  const afterSourceSwitch = await sourcePanel.boundingBox();
  expect(afterSourceSwitch).toMatchObject({
    height: beforeSourceSwitch?.height,
    width: beforeSourceSwitch?.width,
  });
  await expect(
    page.locator('[data-demo-id="export-surface"] [data-demo-id="export-continue-button"]'),
  ).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 720 });
  const mobileBoxes = await Promise.all([sourcePanel.boundingBox(), selectedPanel.boundingBox()]);
  expect(mobileBoxes[0]?.height).toBeCloseTo(mobileBoxes[1]?.height ?? 0, 0);
  await expect(actionSlot).toBeVisible();
  await expect(continueButton.locator("span")).toBeHidden();
  await expect(continueButton).toHaveAccessibleName("Continue");
  const compactActionBox = await continueButton.boundingBox();
  expect(compactActionBox).not.toBeNull();
  expect(compactActionBox?.width).toBe(compactActionBox?.height);
  await continueButton.hover();
  await expect(actionSlot.getByRole("tooltip")).toHaveText("Continue");
  await assertLocalRequests();
});

async function getSidebarControlGeometry(locator: Locator) {
  return locator.evaluate((element) => {
    const icon = element.querySelector("svg");
    if (!icon) throw new Error("Missing sidebar control icon");
    const itemBox = element.getBoundingClientRect();
    const iconBox = icon.getBoundingClientRect();
    const style = window.getComputedStyle(element);

    return {
      height: itemBox.height,
      iconLeft: iconBox.left - itemBox.left,
      iconRight: itemBox.right - iconBox.right,
      paddingLeft: style.paddingLeft,
      paddingRight: style.paddingRight,
      width: itemBox.width,
    };
  });
}

async function expectSidebarNavigation(page: Page, expectedWidth: 64 | 240) {
  await page.mouse.move(320, 200);
  const sidebar = page.locator('[data-demo-id="app-sidebar"]');
  const tabsList = page.locator('[data-demo-id="product-tabs-list"]');
  const tabs = tabsList.locator('[data-demo-id^="tab-"]');
  const listStyle = await tabsList.evaluate((element) => {
    const style = window.getComputedStyle(element);
    return {
      borderWidth: style.borderWidth,
      columnGap: style.columnGap,
      flexDirection: style.flexDirection,
      width: element.getBoundingClientRect().width,
    };
  });
  const tabStyles = await tabs.evaluateAll((elements) =>
    elements.map((element) => {
      const style = window.getComputedStyle(element);
      return {
        backgroundColor: style.backgroundColor,
        borderRadius: style.borderRadius,
        borderWidth: style.borderWidth,
        fontWeight: style.fontWeight,
        height: element.getBoundingClientRect().height,
      };
    }),
  );
  const tabIconOrders = await tabs.evaluateAll((elements) =>
    elements.map((element) => ({
      firstChild: element.firstElementChild?.tagName.toLowerCase() ?? null,
      iconIndex: [...element.children].findIndex((child) => child.tagName.toLowerCase() === "svg"),
      labelIndex: [...element.children].findIndex((child) =>
        child.hasAttribute("data-sidebar-label"),
      ),
    })),
  );

  expect(await sidebar.evaluate((element) => element.getBoundingClientRect().width)).toBe(
    expectedWidth,
  );
  expect(listStyle).toEqual({
    borderWidth: "0px",
    columnGap: "4px",
    flexDirection: "column",
    width: expectedWidth - 16,
  });
  expect(tabStyles).toHaveLength(productTabs.length);
  expect(new Set(tabStyles.map(({ borderWidth }) => borderWidth))).toEqual(new Set(["0px"]));
  expect(new Set(tabStyles.map(({ height }) => height)).size).toBe(1);
  expect(new Set(tabStyles.map(({ height }) => height))).toEqual(new Set([40]));
  expect(tabIconOrders).toEqual(
    tabIconOrders.map(() => ({ firstChild: "svg", iconIndex: 0, labelIndex: 1 })),
  );

  const active = tabsList.locator('[data-demo-id^="tab-"][aria-selected="true"]');
  const inactive = tabsList.locator('[data-demo-id^="tab-"][aria-selected="false"]').first();
  await expect.poll(() => getBackgroundColor(inactive)).toBe("rgba(0, 0, 0, 0)");
  const restingInactiveColor = await inactive.evaluate(
    (element) => window.getComputedStyle(element).color,
  );
  const activeColor = await active.evaluate((element) => window.getComputedStyle(element).color);
  expect(await getBackgroundColor(active)).not.toBe("rgba(0, 0, 0, 0)");
  expect(await getBackgroundColor(inactive)).toBe("rgba(0, 0, 0, 0)");
  expect(await active.evaluate((element) => window.getComputedStyle(element).boxShadow)).toBe(
    "none",
  );
  expect(restingInactiveColor).not.toBe(activeColor);
  expect(
    Number(await active.evaluate((element) => window.getComputedStyle(element).fontWeight)),
  ).toBe(Number(await inactive.evaluate((element) => window.getComputedStyle(element).fontWeight)));
  await inactive.hover();
  expect(await getBackgroundColor(inactive)).not.toBe("rgba(0, 0, 0, 0)");
  expect(await inactive.evaluate((element) => window.getComputedStyle(element).boxShadow)).toBe(
    "none",
  );
  await expect(inactive).toHaveCSS("border-width", "0px");
  await expect(inactive).toHaveCSS("outline-style", "none");
  const label = inactive.locator('[data-sidebar-label=""]');
  const tooltip = inactive.locator('[role="tooltip"]');
  if (expectedWidth === 64) {
    await expect(label).toBeHidden();
    await expect(tooltip).toBeVisible();
    expect(
      await tabs.evaluateAll((elements) =>
        elements.map((element) => {
          const icon = element.querySelector("svg");
          if (!icon) return Number.POSITIVE_INFINITY;
          const rowBox = element.getBoundingClientRect();
          const iconBox = icon.getBoundingClientRect();
          return Math.abs(iconBox.left + iconBox.width / 2 - (rowBox.left + rowBox.width / 2));
        }),
      ),
    ).toEqual(Array.from({ length: productTabs.length }, () => 0));
  } else {
    await expect(label).toBeVisible();
    await expect(tooltip).toBeHidden();
  }
}

async function expectSidebarActions(page: Page) {
  const actions = page.locator('[data-demo-id="sidebar-actions"]');
  const buttons = actions.locator("button:visible");
  const desktop = (page.viewportSize()?.width ?? 0) >= 1024;
  const groupStyle = await actions.evaluate((element) => {
    const style = window.getComputedStyle(element);
    return {
      borderWidth: style.borderWidth,
      columnGap: style.columnGap,
      flexDirection: style.flexDirection,
    };
  });
  const buttonStyles = await buttons.evaluateAll((elements) =>
    elements.map((element) => {
      const style = window.getComputedStyle(element);
      return {
        backgroundColor: style.backgroundColor,
        borderRadius: style.borderRadius,
        borderWidth: style.borderWidth,
        height: element.getBoundingClientRect().height,
      };
    }),
  );

  expect(groupStyle).toEqual({ borderWidth: "0px", columnGap: "4px", flexDirection: "column" });
  expect(buttonStyles).toHaveLength(desktop ? 3 : 2);
  expect(
    await buttons.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("data-demo-id")),
    ),
  ).toEqual(["theme-toggle", "language-toggle", ...(desktop ? ["sidebar-toggle"] : [])]);
  expect(new Set(buttonStyles.map(({ height }) => height)).size).toBe(1);
  expect(new Set(buttonStyles.map(({ height }) => height))).toEqual(new Set([40]));
  expect(new Set(buttonStyles.map(({ borderWidth }) => borderWidth))).toEqual(new Set(["0px"]));
  const preferenceButtons = page.locator(
    '[data-demo-id="language-toggle"], [data-demo-id="theme-toggle"]',
  );
  const preferenceBackgrounds = await preferenceButtons.evaluateAll((elements) =>
    elements.map((element) => window.getComputedStyle(element).backgroundColor),
  );
  expect(new Set(preferenceBackgrounds).size).toBe(1);
  expect(preferenceBackgrounds[0]).toBe("rgba(0, 0, 0, 0)");
  const accountMenu = page.locator('[data-demo-id="account-menu"]');
  await expect(accountMenu).toHaveCSS("border-width", "0px");
  await expect(accountMenu).toHaveCSS("height", "64px");
  await expect(page.locator('[data-demo-id="workspace-search"]')).toHaveCount(0);
  await accountMenu.hover();
  expect(
    await accountMenu.evaluate((element) => window.getComputedStyle(element).boxShadow),
  ).not.toContain("inset");
  expect(await getBackgroundColor(accountMenu)).not.toBe("rgba(0, 0, 0, 0)");

  if (
    (await page
      .locator('[data-demo-id="app-sidebar"]')
      .evaluate((element) => element.getBoundingClientRect().width)) === 64
  ) {
    expect(
      await buttons.evaluateAll((elements) =>
        elements.map((element) => {
          const icon = [...element.children].find(
            (child) =>
              !child.matches('[data-sidebar-label=""]') && !child.matches('[role="tooltip"]'),
          );
          if (!icon) return Number.POSITIVE_INFINITY;
          const rowBox = element.getBoundingClientRect();
          const iconBox = icon.getBoundingClientRect();
          return Math.abs(iconBox.left + iconBox.width / 2 - (rowBox.left + rowBox.width / 2));
        }),
      ),
    ).toEqual(Array.from({ length: buttonStyles.length }, () => 0));
  }
}

async function expectTonalTabGroup(tabsList: Locator) {
  await tabsList.page().mouse.move(1, 200);
  const triggers = tabsList.getByRole("tab");
  const listStyle = await tabsList.evaluate((element) => {
    const style = window.getComputedStyle(element);
    return {
      borderWidth: style.borderWidth,
      columnGap: style.columnGap,
      overflow: style.overflow,
      padding: style.padding,
    };
  });
  const triggerStyles = await triggers.evaluateAll((elements) =>
    elements.map((element) => {
      const style = window.getComputedStyle(element);
      return {
        borderRadius: style.borderRadius,
        borderWidth: style.borderWidth,
        fontWeight: style.fontWeight,
      };
    }),
  );

  expect(listStyle).toEqual({
    borderWidth: "0px",
    columnGap: "4px",
    overflow: "visible",
    padding: "0px",
  });
  expect(triggerStyles.length).toBeGreaterThan(1);
  expect(new Set(triggerStyles.map(({ borderWidth }) => borderWidth))).toEqual(new Set(["0px"]));

  const active = tabsList.getByRole("tab", { selected: true });
  const inactive = tabsList.getByRole("tab", { selected: false }).first();
  await expect.poll(() => getBackgroundColor(inactive)).toBe("rgba(0, 0, 0, 0)");
  const restingInactiveColor = await inactive.evaluate(
    (element) => window.getComputedStyle(element).color,
  );
  const activeColor = await active.evaluate((element) => window.getComputedStyle(element).color);
  expect(await getBackgroundColor(active)).not.toBe("rgba(0, 0, 0, 0)");
  expect(await getBackgroundColor(inactive)).toBe("rgba(0, 0, 0, 0)");
  expect(restingInactiveColor).not.toBe(activeColor);
  expect(
    Number(await active.evaluate((element) => window.getComputedStyle(element).fontWeight)),
  ).toBe(Number(await inactive.evaluate((element) => window.getComputedStyle(element).fontWeight)));
  await inactive.hover();
  expect(await getBackgroundColor(inactive)).not.toBe("rgba(0, 0, 0, 0)");
  expect(await inactive.evaluate((element) => window.getComputedStyle(element).boxShadow)).toBe(
    "none",
  );
  await expect(inactive).toHaveCSS("border-width", "0px");
  await expect(inactive).toHaveCSS("outline-style", "none");
}

async function expectUniformUiFont(page: Page) {
  const families = await page
    .locator('[data-demo-id="app-shell"] *')
    .evaluateAll((elements) =>
      Array.from(new Set(elements.map((element) => window.getComputedStyle(element).fontFamily))),
    );
  expect(families.length).toBeGreaterThan(0);
  expect(families.every((family) => family.startsWith('"Noto Sans'))).toBe(true);
}

async function expectFlatWorkflowContent(surface: Locator) {
  await expect(surface).toBeVisible();
  expect(
    await surface.evaluate((element) => {
      const style = window.getComputedStyle(element);
      return {
        backgroundColor: style.backgroundColor,
        borderRadius: style.borderRadius,
        borderWidth: style.borderWidth,
        boxShadow: style.boxShadow,
        overflowX: style.overflowX,
        overflowY: style.overflowY,
      };
    }),
  ).toMatchObject({
    borderRadius: "0px",
    borderWidth: "0px",
    boxShadow: "none",
    overflowX: "hidden",
    overflowY: "hidden",
  });
  expect(await getBackgroundColor(surface)).not.toBe("rgba(0, 0, 0, 0)");
}

async function expectContainedBy(parent: Locator, child: Locator) {
  const [parentBox, childBox] = await Promise.all([parent.boundingBox(), child.boundingBox()]);
  expect(parentBox).not.toBeNull();
  expect(childBox).not.toBeNull();
  expect(childBox?.x ?? 0).toBeGreaterThanOrEqual((parentBox?.x ?? 0) - 1);
  expect(childBox?.y ?? 0).toBeGreaterThanOrEqual((parentBox?.y ?? 0) - 1);
  expect((childBox?.x ?? 0) + (childBox?.width ?? 0)).toBeLessThanOrEqual(
    (parentBox?.x ?? 0) + (parentBox?.width ?? 0) + 1,
  );
  expect((childBox?.y ?? 0) + (childBox?.height ?? 0)).toBeLessThanOrEqual(
    (parentBox?.y ?? 0) + (parentBox?.height ?? 0) + 1,
  );
}

test("@core @regression @employees @units @editor opens a blank state with all product surfaces", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);

  await expect(page.locator('[data-demo-id="app-sidebar"]')).toHaveCSS("border-right-width", "0px");

  const header = page.locator('[data-demo-id="app-header"]');
  const sidebar = page.locator('[data-demo-id="app-sidebar"]');
  const navigation = page.locator('[data-demo-id="product-navigation"]');
  const actions = page.locator('[data-demo-id="sidebar-actions"]');
  await expect(sidebar.locator('[data-demo-id="product-navigation"]')).toHaveCount(1);
  await expect(sidebar.locator('[data-demo-id="sidebar-actions"]')).toHaveCount(1);
  await expect(header).toHaveCount(0);
  await expect(sidebar.getByText("Org Tools", { exact: true })).toBeHidden();
  const mark = sidebar.locator('[data-demo-id="sidebar-header"] img');
  await expect(mark).toHaveAttribute("src", "/favicon.svg");
  await expect(mark).toHaveAttribute("alt", "");
  await mark.evaluate((image: HTMLImageElement) => image.decode());
  await expect(page.locator('[data-demo-id="app-title"]')).toHaveCount(0);
  await expect(sidebar).toHaveCSS("box-shadow", "none");
  const navigationBox = await navigation.boundingBox();
  const actionsBox = await actions.boundingBox();
  expect(navigationBox).not.toBeNull();
  expect(actionsBox).not.toBeNull();
  expect(navigationBox?.y ?? 0).toBeLessThan(actionsBox?.y ?? 0);
  const account = sidebar.locator('[data-demo-id="account-menu"]');
  await expect(account.locator('[aria-hidden="true"]').first()).toBeVisible();
  expect((await account.boundingBox())?.y).toBeLessThan(navigationBox?.y ?? 0);
  await page.locator('[data-demo-id="theme-toggle"]').click();
  const themeDialog = page.locator('[data-demo-id="theme-dialog"]');
  await expect(themeDialog).toBeVisible();
  const darkThemeOption = themeDialog.locator('label:has(input[value="dark"])');
  await expectStableHoverGeometry(darkThemeOption);
  await themeDialog.locator('label:has(input[value="dark"])').click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expectSidebarNavigation(page, 64);
  await expectSidebarActions(page);
  await page.locator('[data-demo-id="theme-toggle"]').click();
  await expect(themeDialog).toBeVisible();
  await themeDialog.locator('label:has(input[value="light"])').click();
  await page.locator('[data-demo-id="language-toggle"]').click();
  const languageDialog = page.locator('[data-demo-id="language-dialog"]');
  await expect(languageDialog).toBeVisible();
  await expectStableHoverGeometry(languageDialog.locator('label:has(input[type="radio"])').first());
  await page.keyboard.press("Escape");
  await expectStablePressedGeometry(page.locator('[data-demo-id="tab-units"]'));
  await expectUniformUiFont(page);
  expect(
    await page
      .locator('[data-demo-id^="tab-"]')
      .evaluateAll((tabs) => tabs.map((tab) => tab.getAttribute("data-demo-id"))),
  ).toEqual(["tab-employees", "tab-units", "tab-org-editor", "tab-calendar", "tab-export"]);
  for (const tabName of productTabs) {
    const tab = page.getByRole("tab", { name: tabName, exact: true });
    await expect(tab).toBeVisible();
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    if (tabName === "Calendar") {
      await expect(page.locator('[data-demo-id="calendar-month-grid"]')).toBeVisible();
    } else {
      await expect(page.locator('[data-demo-id="top-level-empty-state"]')).toBeVisible();
    }
  }
  const unitsTab = page.getByRole("tab", { name: "Units", exact: true });
  await unitsTab.focus();
  await unitsTab.press("End");
  await expect(page.getByRole("tab", { name: "Download", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("tab", { name: "Administration", exact: true })).toHaveCount(0);
  await openAdministration(page);
  await expect(page.locator('[data-demo-id="app-title"]')).toHaveText("Administration");
  const administrationTabs = page.locator('[data-demo-id="administration-tabs-list"]');
  await expect(administrationTabs.getByRole("tab")).toHaveCount(7);
  await expect(administrationTabs.getByRole("tab", { name: "Registration" })).toBeVisible();
  await expect(administrationTabs.getByRole("tab", { name: "Integrations" })).toBeVisible();
  await expect(administrationTabs.locator("svg")).toHaveCount(7);
  await expect(administrationTabs).toHaveCSS("justify-content", "flex-start");
  await page.locator('[data-demo-id="account-menu"]').click();
  await page.getByRole("button", { name: "Change password", exact: true }).click();
  const passwordBody = page.locator('[data-demo-id="change-password-body"]');
  await expect(passwordBody).toHaveCSS("padding-left", "20px");
  await expect(passwordBody).toHaveCSS("padding-right", "20px");
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Editor", exact: true }).click();
  await expect(page.locator('[data-demo-id="org-view-toolbar"]')).toHaveCount(0);
  await expect(page.locator('[data-demo-id="org-editor-actions"]')).toBeVisible();
  await expect(page.locator('[data-demo-id="org-editor-view-image-export-action"]')).toBeVisible();
  await expect(page.locator('[data-demo-id="org-editor-search"]')).toHaveCount(0);
  await expect(page.locator('[data-demo-id="org-editor-focus-primary-unit-button"]')).toHaveCount(
    0,
  );
  expect(consoleErrors.filter((message) => message.includes("INVALID_KEY"))).toEqual([]);

  await assertLocalRequests();
});

test("@regression @localization @access navigates directly and keeps record search", async ({
  page,
}) => {
  await openBlankState(page);
  for (const shortcut of ["Control+k", "Meta+k"]) {
    await page.keyboard.press(shortcut);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await replaceWithSyntheticState(page);
  await page.locator('[data-demo-id="tab-employees"]').click();
  await expect(page.getByText("Workspace", { exact: true })).toHaveCount(0);
  await expect(
    page.locator('[data-demo-id="employees-search"]').getByRole("searchbox"),
  ).toBeVisible();
});

test("@regression @localization keeps interaction cues accessible with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openBlankState(page);

  const tab = page.locator('[data-demo-id="tab-units"]');
  const action = page.locator('[data-demo-id="account-menu"]');
  await tab.focus();

  const reducedMotionStyle = await tab.evaluate((element) => {
    const style = window.getComputedStyle(element);
    return {
      boxShadow: style.boxShadow,
      transform: style.transform,
      transitionDuration: style.transitionDuration,
    };
  });
  expect(reducedMotionStyle.transform).toBe("none");
  expect(reducedMotionStyle.transitionDuration).toBe("0s");
  expect(reducedMotionStyle.boxShadow).not.toBe("none");
  await expect(page.locator('[data-demo-id="app-sidebar"]')).toHaveCSS(
    "transition-property",
    "none",
  );
  await expect(action).toHaveCSS("border-width", "0px");
  await expectUniformUiFont(page);
});

test("@regression @localization contains the collapsible sidebar at narrow and desktop widths", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openBlankState(page);
  await page.locator('[data-demo-id="tab-employees"]').click();

  const header = page.locator('[data-demo-id="app-header"]');
  const sidebar = page.locator('[data-demo-id="app-sidebar"]');
  const sidebarToggle = page.locator('[data-demo-id="sidebar-toggle"]');
  const accountLabel = page.locator('[data-demo-id="account-menu"] [data-sidebar-label]');
  const mark = sidebar.locator('[data-demo-id="sidebar-header"] img');

  await expectSidebarNavigation(page, 64);
  await expectSidebarActions(page);
  expect(await getBackgroundColor(header)).not.toBe("rgba(0, 0, 0, 0)");
  await expect(accountLabel).toBeHidden();
  await expect(sidebarToggle).toBeHidden();
  await expect(page.locator('[data-demo-id="account-menu"]')).toHaveAccessibleName("Account menu");
  await page.locator('[data-demo-id="account-menu"]').click();
  await page.getByRole("button", { name: "Change password", exact: true }).click();
  await expect(page.locator('[data-demo-id="change-password-body"]')).toHaveCSS(
    "padding-left",
    "20px",
  );
  await expect(page.locator('[data-demo-id="change-password-body"]')).toHaveCSS(
    "padding-right",
    "20px",
  );
  await page.keyboard.press("Escape");
  expect(await header.evaluate((element) => element.getBoundingClientRect().height)).toBe(64);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  for (const width of [1024, 1280]) {
    await page.setViewportSize({ width, height: 720 });
    await expectSidebarNavigation(page, 64);
    await expectSidebarActions(page);
    expect(await getBackgroundColor(header)).not.toBe("rgba(0, 0, 0, 0)");
    await expect(accountLabel).toBeHidden();
    await expect(sidebarToggle).toBeVisible();
    await expectStableHoverGeometry(sidebarToggle);
    await expectStablePressedGeometry(sidebarToggle);
    const compactMark = await mark.boundingBox();
    expect(compactMark).toMatchObject({ width: 32, height: 32 });
    const compactNavigationItem = page.locator('[data-demo-id="tab-units"]');
    const [toggleStyle, compactToggleGeometry, compactNavigationGeometry] = await Promise.all([
      sidebarToggle.evaluate((element) => {
        const style = window.getComputedStyle(element);
        return {
          backgroundColor: style.backgroundColor,
          borderRadius: style.borderRadius,
          boxShadow: style.boxShadow,
          color: style.color,
        };
      }),
      getSidebarControlGeometry(sidebarToggle),
      getSidebarControlGeometry(compactNavigationItem),
    ]);
    expect(toggleStyle).toMatchObject({
      borderRadius: "12px",
      boxShadow: "none",
    });
    expect(compactToggleGeometry).toEqual(compactNavigationGeometry);
    expect(compactToggleGeometry).toMatchObject({
      height: 40,
      iconLeft: 14,
      iconRight: 14,
      paddingLeft: "14px",
      paddingRight: "14px",
      width: 48,
    });
    expect(toggleStyle.color).not.toBe(toggleStyle.backgroundColor);
    const [compactToggleIconBox, compactNavigationIconBox] = await Promise.all([
      sidebarToggle.locator("svg").boundingBox(),
      compactNavigationItem.locator("svg").boundingBox(),
    ]);
    expect(compactToggleIconBox).not.toBeNull();
    expect(compactNavigationIconBox).not.toBeNull();
    expect(compactToggleIconBox?.x ?? 0).toBeCloseTo(compactNavigationIconBox?.x ?? 0, 1);
    expect(await header.evaluate((element) => element.getBoundingClientRect().height)).toBe(64);
    const selectedBeforeCollapse = await page
      .locator('[data-demo-id="product-tabs-list"] [aria-selected="true"]')
      .getAttribute("data-demo-id");
    const transitionSamples = await sidebar.evaluate(async (sidebarElement) => {
      const icon = sidebarElement.querySelector('[data-demo-id="tab-units"] svg');
      const label = sidebarElement.querySelector('[data-demo-id="tab-units"] [data-sidebar-label]');
      const toggle = sidebarElement.querySelector<HTMLButtonElement>(
        '[data-demo-id="sidebar-toggle"]',
      );
      const toggleIcon = toggle?.querySelector("svg");
      if (!icon || !label || !toggle || !toggleIcon) {
        throw new Error("Missing sidebar transition fixture");
      }

      const samples: Array<{
        iconLeft: number;
        labelOpacity: number;
        toggleIconLeft: number;
        width: number;
      }> = [];
      const startedAt = performance.now();
      toggle.click();

      await new Promise<void>((resolve) => {
        const sample = () => {
          const sidebarBox = sidebarElement.getBoundingClientRect();
          const iconBox = icon.getBoundingClientRect();
          samples.push({
            iconLeft: iconBox.left,
            labelOpacity: Number(window.getComputedStyle(label).opacity),
            toggleIconLeft: toggleIcon.getBoundingClientRect().left,
            width: sidebarBox.width,
          });
          if (performance.now() - startedAt >= 280) {
            resolve();
            return;
          }
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });

      return samples;
    });
    await expect(sidebar).toHaveAttribute("data-collapsed", "false");
    expect(transitionSamples.length).toBeGreaterThanOrEqual(5);
    expect(transitionSamples.at(-1)?.width).toBe(240);
    for (let index = 1; index < transitionSamples.length; index += 1) {
      expect(transitionSamples[index]?.width ?? 0).toBeGreaterThanOrEqual(
        (transitionSamples[index - 1]?.width ?? 0) - 0.5,
      );
      expect(transitionSamples[index]?.labelOpacity ?? 0).toBeGreaterThanOrEqual(
        (transitionSamples[index - 1]?.labelOpacity ?? 0) - 0.03,
      );
    }
    expect(
      Math.max(...transitionSamples.map(({ iconLeft }) => iconLeft)) -
        Math.min(...transitionSamples.map(({ iconLeft }) => iconLeft)),
    ).toBeLessThanOrEqual(0.5);
    expect(
      Math.max(...transitionSamples.map(({ toggleIconLeft }) => toggleIconLeft)) -
        Math.min(...transitionSamples.map(({ toggleIconLeft }) => toggleIconLeft)),
    ).toBeLessThanOrEqual(0.5);
    expect(transitionSamples.at(-1)?.labelOpacity).toBe(1);
    await expectSidebarNavigation(page, 240);
    await expect(accountLabel).toBeVisible();
    await expect(page.locator('[data-demo-id="account-menu"]')).toHaveCSS("border-width", "1px");
    const [expandedHeaderBox, expandedToggleBox, expandedToggleGeometry] = await Promise.all([
      page.locator('[data-demo-id="sidebar-header"]').boundingBox(),
      sidebarToggle.boundingBox(),
      getSidebarControlGeometry(sidebarToggle),
    ]);
    expect(await mark.boundingBox()).toEqual(compactMark);
    expect(expandedHeaderBox).not.toBeNull();
    expect(expandedToggleBox).not.toBeNull();
    expect(expandedToggleGeometry).toEqual(await getSidebarControlGeometry(compactNavigationItem));
    await expect(sidebar.getByText("Org Tools", { exact: true })).toBeVisible();
    await expect(sidebarToggle).toHaveText("Collapse");
    expect(expandedToggleBox?.x ?? 0).toBeCloseTo((expandedHeaderBox?.x ?? 0) + 8, 1);
    const [expandedToggleIconBox, expandedNavigationIconBox] = await Promise.all([
      sidebarToggle.locator("svg").boundingBox(),
      compactNavigationItem.locator("svg").boundingBox(),
    ]);
    expect(expandedToggleIconBox).not.toBeNull();
    expect(expandedNavigationIconBox).not.toBeNull();
    expect(expandedToggleIconBox?.x ?? 0).toBeCloseTo(expandedNavigationIconBox?.x ?? 0, 1);
    await expect(
      page.locator('[data-demo-id="product-tabs-list"] [aria-selected="true"]'),
    ).toHaveAttribute("data-demo-id", selectedBeforeCollapse ?? "tab-org-editor");
    await sidebarToggle.click();
    await expect(sidebar).toHaveAttribute("data-collapsed", "true");
    await expectSidebarNavigation(page, 64);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
});

async function expectWorkspacePalette(shell: Locator, expected: Record<string, string>) {
  const { tokens, contrast } = await shell.evaluate((element) => {
    const style = getComputedStyle(element);
    const token = (name: string) => style.getPropertyValue(`--${name}`).trim();
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Missing canvas color support");

    const luminance = (name: string) => {
      const color = token(name);
      if (!CSS.supports("color", color)) throw new Error(`Invalid color ${name}`);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const pixel = context.getImageData(0, 0, 1, 1).data;
      const linear = (channel: number) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      };
      return (
        0.2126 * linear(pixel[0] ?? 0) +
        0.7152 * linear(pixel[1] ?? 0) +
        0.0722 * linear(pixel[2] ?? 0)
      );
    };

    function ratio(text: string, surface: string) {
      const a = luminance(text);
      const b = luminance(surface);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    }

    return {
      tokens: Object.fromEntries(
        [
          "accent",
          "accent-strong",
          "background",
          "primary",
          "signal",
          "shell",
          "sidebar-active",
          "ring",
        ].map((name) => [name, token(name)]),
      ),
      contrast: {
        body: ratio("foreground", "background"),
        muted: ratio("muted-foreground", "muted"),
        primary: ratio("primary-foreground", "primary"),
        selected: ratio("signal", "sidebar-active"),
        destructive: ratio("destructive-foreground", "destructive"),
        error: ratio("destructive", "card"),
      },
    };
  });

  expect(tokens.shell).not.toBe(tokens.background);
  expect(tokens.signal).toBe(tokens.primary);
  expect(tokens.ring).toBe(tokens.signal);
  expect(tokens["sidebar-active"]).toBe(tokens.accent);
  for (const [name, color] of Object.entries(expected)) {
    expect(normalizeCssToken(tokens[name] ?? ""), name).toBe(color);
  }
  for (const [name, ratio] of Object.entries(contrast)) {
    expect(ratio, name).toBeGreaterThanOrEqual(4.5);
  }
}

test("@regression @editor uses inset desktop workflows with a distinct Editor canvas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openBlankState(page);

  const shell = page.locator('[data-demo-id="app-shell"]');
  const header = page.locator('[data-demo-id="app-header"]');
  const lightShellBackground = await getBackgroundColor(shell);
  expect(lightShellBackground).not.toBe("rgba(0, 0, 0, 0)");
  await expectWorkspacePalette(shell, {
    accent: "oklch(0.951 0.019 185)",
    "accent-strong": "oklch(0.901 0.037 185)",
    primary: "oklch(0.435 0.075 185)",
    shell: "oklch(0.979 0.003 210)",
  });
  await expect(header).toHaveCount(0);
  await expectTransparentBackground(page.locator('[data-demo-id="top-level-empty-state"]'));

  await replaceWithSyntheticState(page);
  await page.locator('[data-demo-id="tab-org-editor"]').click();
  const editorCanvas = page.locator('[data-demo-id="org-editor-canvas"]');
  const editorCanvasBox = await editorCanvas.boundingBox();
  expect(editorCanvasBox).not.toBeNull();

  const surfaces = [
    ["tab-units", '[data-demo-id="units-surface"]', ['[data-demo-id="units-employee-header"]']],
    ["tab-employees", '[data-demo-id="employees-surface"]', ['[data-demo-id="employees-search"]']],
    ["tab-calendar", '[data-demo-id="calendar-tab"]', ['[data-demo-id="calendar-header"]']],
    [
      "tab-export",
      '[data-demo-id="export-surface"]',
      [
        '[data-demo-id="export-source-tabs"]',
        '[data-demo-id="export-selected-panel"] > div:first-child',
      ],
    ],
  ] as const;

  for (const [tabDemoId, selector, leadingSelectors] of surfaces) {
    await page.locator(`[data-demo-id="${tabDemoId}"]`).click();
    await expect(header).toBeVisible();
    expect(await header.evaluate((element) => element.getBoundingClientRect().height)).toBe(64);
    const surface = page.locator(selector);
    await expectFlatWorkflowContent(surface);
    const panel = page.locator(".workspace-panel:visible");
    await expect(panel).toHaveCSS("border-radius", "16px");
    await expect(panel).toHaveCSS("border-width", "1px");
    await expectContainedBy(panel, surface);
    const surfaceBox = await surface.boundingBox();
    expect(surfaceBox).not.toBeNull();
    expect(Math.abs((surfaceBox?.y ?? 0) - (editorCanvasBox?.y ?? 0) - 64)).toBeLessThanOrEqual(1);
    expect(Math.abs((surfaceBox?.x ?? 0) - (editorCanvasBox?.x ?? 0) - 21)).toBeLessThanOrEqual(1);
    expect(
      Math.abs((surfaceBox?.width ?? 0) - (editorCanvasBox?.width ?? 0) + 42),
    ).toBeLessThanOrEqual(1);
    for (const leadingSelector of leadingSelectors) {
      await expectContainedBy(surface, page.locator(leadingSelector));
    }
  }

  await page.locator('[data-demo-id="tab-org-editor"]').click();
  await expect(header).toHaveCount(0);
  const canvas = page.locator('[data-demo-id="org-editor-canvas"]');
  await expect(canvas).toHaveCSS("background-image", /radial-gradient/);
  expect(await getBackgroundColor(canvas)).not.toBe(lightShellBackground);
  expect(await getBackgroundColor(canvas)).not.toBe("rgba(0, 0, 0, 0)");

  await page.locator('[data-demo-id="tab-employees"]').click();
  const employeeCard = page.locator('[data-demo-id="employees-list"] article').first();
  await expect(employeeCard).toBeVisible();
  await expectTransparentBackground(employeeCard);

  await selectDialogRadio(page, "theme-toggle", "theme-dialog", "dark");
  await expect(page.locator("html")).toHaveClass(/dark/);
  const darkShellBackground = await getBackgroundColor(shell);
  expect(darkShellBackground).not.toBe(lightShellBackground);
  await expectWorkspacePalette(shell, {
    accent: "oklch(0.305 0.03 185)",
    "accent-strong": "oklch(0.366 0.048 185)",
    primary: "oklch(0.79 0.093 181)",
    shell: "oklch(0.17 0.006 210)",
  });
  await expectTransparentBackground(employeeCard);
  expect(await getBackgroundColor(header)).not.toBe("rgba(0, 0, 0, 0)");
  expect(await getBackgroundColor(page.locator('[data-demo-id="employees-surface"]'))).not.toBe(
    "rgba(0, 0, 0, 0)",
  );
});

test("@core @regression @output @access keeps JSON and Template as authorized Download outputs", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await expect(page.locator('[data-demo-id="org-editor-view-image-export-action"]')).toBeVisible();
  await expect(page.locator('[data-demo-id="org-editor-search"]')).toHaveCount(0);
  await replaceWithSyntheticState(page);

  await page.getByRole("tab", { name: "Download", exact: true }).click();
  await page
    .getByRole("button", { name: "Add Unit Employees to download", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const settings = page.getByRole("dialog").filter({ hasText: "Download settings" });
  await expect(settings.getByRole("tab", { name: "CSV", exact: true })).toHaveCount(0);
  await expect(settings.getByRole("tab", { name: "JSON", exact: true })).toBeVisible();
  const tagsRow = settings.locator('[data-demo-id="json-top-level-field-tags"]');
  const unitsRow = settings.locator('[data-demo-id="json-top-level-field-units"]');
  await expect(tagsRow).toBeVisible();
  await expect(unitsRow).toBeVisible();
  await tagsRow.getByRole("checkbox", { name: "Tags", exact: true }).click();
  await unitsRow.getByRole("checkbox", { name: "Units", exact: true }).click();
  await tagsRow
    .getByRole("button", { name: "Drag Tags to reorder", exact: true })
    .dragTo(unitsRow, { targetPosition: { x: 8, y: 2 } });
  const downloadPromise = page.waitForEvent("download");
  await settings.getByRole("button", { name: "Download", exact: true }).click();
  const jsonDownload = await downloadPromise;
  expect(jsonDownload.suggestedFilename()).toBe("org-tools-export.json");
  const jsonPath = await jsonDownload.path();
  const records = JSON.parse(await readFile(jsonPath ?? "", "utf8")) as Array<
    Record<string, unknown>
  >;
  expect(Object.keys(records[0] ?? {})).toEqual(["username", "tags", "units"]);
  await settings.getByRole("tab", { name: "Template", exact: true }).click();
  await expect(settings.locator('[data-demo-id="export-row-mode"]')).toHaveCount(0);
  const formatInput = settings.getByLabel("Format", { exact: true });
  await expect(formatInput).toHaveAttribute("placeholder", "Type @ to add tokens");
  const formatHelp = settings.getByRole("button", {
    name: "Token suggestions help",
    exact: true,
  });
  await formatHelp.hover();
  await expect(settings.getByRole("tooltip")).toBeVisible();
  await expect(settings.getByRole("tooltip")).toContainText("Type @ to open token suggestions.");
  await formatInput.fill("@full");
  const suggestions = settings.locator('[data-demo-id="template-token-suggestions"]');
  await expect(suggestions).toContainText("{fullName}");
  await formatInput.press("Enter");
  await expect(formatInput).toHaveValue("{fullName}");
  await formatInput.fill("{fullName}\n{fullName}\n\n");
  const keepUniqueLines = settings.getByRole("checkbox", {
    name: "Keep only unique values",
    exact: true,
  });
  await expect(keepUniqueLines).not.toBeChecked();
  await keepUniqueLines.click();
  await expect(keepUniqueLines).toBeChecked();
  const removeEmptyLines = settings.getByRole("checkbox", {
    name: "Remove empty lines",
    exact: true,
  });
  await expect(removeEmptyLines).not.toBeChecked();
  await removeEmptyLines.click();
  await expect(removeEmptyLines).toBeChecked();
  const templatePromise = page.waitForEvent("download");
  await settings.getByRole("button", { name: "Download", exact: true }).click();
  const templateDownload = await templatePromise;
  expect(templateDownload.suggestedFilename()).toBe("org-tools-export.txt");
  const templatePath = await templateDownload.path();
  const templateText = await readFile(templatePath ?? "", "utf8");
  expect(templateText).not.toContain("\n\n");
  const templateLines = templateText.split("\n");
  expect(new Set(templateLines).size).toBe(templateLines.length);
  await expect(settings.locator('[data-demo-id="export-actions"] > div')).toHaveCount(0);

  await settings.getByRole("button", { name: "Close", exact: true }).click();
  await page.locator('[data-demo-id="tab-employees"]').click();
  await page.locator('[data-demo-id="employee-model-button"]').click();
  const modelDialog = page.getByRole("dialog", { name: "Employee model", exact: true });
  await modelDialog.getByRole("button", { name: /Directory key/u }).click();
  const modelEditor = modelDialog.locator('[data-demo-id="employee-field-editor"]');
  await expect(modelEditor.getByLabel("Format", { exact: true })).toHaveAttribute(
    "placeholder",
    "Type @ to add tokens",
  );
  await modelEditor.getByRole("button", { name: "Token suggestions help", exact: true }).focus();
  await expect(modelEditor.getByRole("tooltip")).toBeVisible();
  await expect(modelEditor.getByRole("tooltip")).toContainText("Type @ to open token suggestions.");
  const templateFormat = modelEditor.getByLabel("Format", { exact: true });
  await templateFormat.fill("@");
  const templateSuggestions = modelEditor.locator('[data-demo-id="template-token-suggestions"]');
  await expect(templateSuggestions).toBeVisible();
  await expect(templateSuggestions.getByText("{fullName}", { exact: true })).toBeVisible();
  await expect(templateSuggestions.getByText("{unitId}", { exact: true })).toHaveCount(0);
  await expect(templateSuggestions.getByText("{positions}", { exact: true })).toHaveCount(0);
  await modelEditor.getByRole("button", { name: "Cancel", exact: true }).click();
  await modelDialog.getByRole("button", { name: "Close", exact: true }).first().click();

  await assertLocalRequests();
});

test("@regression @employees creates, crops, re-crops, pastes, and removes a local Employee avatar", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await page.getByRole("tab", { name: "Employees", exact: true }).click();
  await page.getByRole("button", { name: "Add Employee", exact: true }).click();
  const employeeDialog = page.getByRole("dialog", { name: "Create Employee" });
  const pngBase64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2R2sAAAAASUVORK5CYII=";
  const pngBuffer = Buffer.from(pngBase64, "base64");

  await employeeDialog.getByLabel("Choose file", { exact: true }).setInputFiles({
    buffer: Buffer.from("<svg></svg>"),
    mimeType: "image/svg+xml",
    name: "avatar.svg",
  });
  await expect(employeeDialog.getByText("Choose a PNG, JPEG, or WebP image.")).toBeVisible();

  await employeeDialog.getByLabel("Choose file", { exact: true }).setInputFiles({
    buffer: pngBuffer,
    mimeType: "image/png",
    name: "avatar.png",
  });
  let cropDialog = page.getByRole("dialog", { name: "Crop avatar" });
  await expect(cropDialog).toBeVisible();
  await cropDialog.getByRole("slider", { name: "Zoom" }).fill("2");
  await cropDialog.getByRole("button", { name: "Use avatar", exact: true }).click();
  const preview = employeeDialog.locator('[data-demo-id="employee-avatar-preview"]');
  await expect(preview).toHaveAttribute("src", /^data:image\/webp;base64,/);
  expect(
    await preview.evaluate(async (element) => {
      const image = element as HTMLImageElement;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }),
  ).toEqual([512, 512]);

  const croppedSource = await preview.getAttribute("src");
  await employeeDialog.getByRole("button", { name: "Adjust crop", exact: true }).click();
  cropDialog = page.getByRole("dialog", { name: "Crop avatar" });
  await cropDialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(preview).toHaveAttribute("src", croppedSource ?? "");

  await employeeDialog.locator("form").evaluate((form, encodedImage) => {
    const bytes = Uint8Array.from(atob(encodedImage), (character) => character.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], "pasted.png", { type: "image/png" }));
    form.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, clipboardData: transfer }));
  }, pngBase64);
  cropDialog = page.getByRole("dialog", { name: "Crop avatar" });
  await expect(cropDialog).toBeVisible();
  await cropDialog.getByRole("button", { name: "Cancel", exact: true }).click();

  await page.evaluate((encodedImage) => {
    const bytes = Uint8Array.from(atob(encodedImage), (character) => character.charCodeAt(0));
    const blob = new Blob([bytes], { type: "image/png" });
    const originalToBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      if (type === "image/webp") {
        callback(null);
        return;
      }
      originalToBlob.call(this, callback, type, quality);
    };
    Object.defineProperty(navigator.clipboard, "read", {
      configurable: true,
      value: async () => [{ getType: async () => blob, types: ["image/png"] }],
    });
  }, pngBase64);
  await employeeDialog.getByRole("button", { name: "Paste image", exact: true }).click();
  cropDialog = page.getByRole("dialog", { name: "Crop avatar" });
  await cropDialog.getByRole("button", { name: "Use avatar", exact: true }).click();
  await expect(preview).toHaveAttribute("src", /^data:image\/png;base64,/);
  await employeeDialog.getByLabel("First name", { exact: true }).fill("Riley");
  await employeeDialog.getByRole("button", { name: "Create", exact: true }).click();

  await page.locator('[data-demo-id="employee-edit-button"]').click();
  const editDialog = page.getByRole("dialog", { name: "Edit Employee" });
  await expect(editDialog.locator('[data-demo-id="employee-avatar-preview"]')).toHaveAttribute(
    "src",
    /^data:image\/png;base64,/,
  );
  await editDialog.getByRole("button", { name: "Remove avatar", exact: true }).click();
  await expect(editDialog.locator('[data-demo-id="employee-avatar-preview"]')).toHaveCount(0);
  await editDialog.getByRole("button", { name: "Save", exact: true }).click();

  await assertLocalRequests();
});

test("@regression @employees creates extensible multi-option and Composite Employee fields", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await page.getByRole("tab", { name: "Employees", exact: true }).click();
  await page.locator('[data-demo-id="employee-model-button"]').click();
  const modelDialog = page.getByRole("dialog", { name: "Employee model", exact: true });

  await modelDialog.getByRole("button", { name: "Add field", exact: true }).click();
  let fieldEditor = modelDialog.locator('[data-demo-id="employee-field-editor"]');
  await fieldEditor.getByRole("tab", { name: "Value", exact: true }).click();
  const requiredRow = fieldEditor
    .getByRole("switch", { name: "Required", exact: true })
    .locator("..");
  expect(
    await requiredRow.evaluate((element) => {
      const style = window.getComputedStyle(element);
      return {
        backgroundColor: style.backgroundColor,
        borderRadius: style.borderRadius,
        borderWidth: style.borderWidth,
        padding: style.padding,
      };
    }),
  ).toEqual({
    backgroundColor: "rgba(0, 0, 0, 0)",
    borderRadius: "0px",
    borderWidth: "0px",
    padding: "0px",
  });
  await fieldEditor.getByLabel("Name", { exact: true }).fill("Skills");
  await fieldEditor.getByLabel("Token key", { exact: true }).fill("skills");
  await fieldEditor.getByRole("combobox").first().click();
  await page.getByRole("option", { name: "Option", exact: true }).click();
  await fieldEditor.getByRole("switch", { name: "Multiple selection", exact: true }).click();
  await fieldEditor.getByRole("switch", { name: "Allow custom options", exact: true }).click();
  await fieldEditor.getByRole("button", { name: "Save", exact: true }).click();

  await modelDialog.getByRole("button", { name: "Add field", exact: true }).click();
  fieldEditor = modelDialog.locator('[data-demo-id="employee-field-editor"]');
  await fieldEditor.getByRole("tab", { name: "Composite", exact: true }).click();
  await fieldEditor.getByLabel("Name", { exact: true }).fill("Certificates");
  await fieldEditor.getByLabel("Token key", { exact: true }).fill("certificates");
  await fieldEditor.getByLabel("Subfield name", { exact: true }).fill("Certificate");
  await fieldEditor.getByRole("button", { name: "Add subfield", exact: true }).click();
  await fieldEditor.getByLabel("Subfield name", { exact: true }).nth(1).fill("Expires");
  await fieldEditor.getByRole("combobox", { name: "Field type", exact: true }).nth(1).click();
  await page.getByRole("option", { name: "Date", exact: true }).click();
  await fieldEditor.getByRole("button", { name: "Save", exact: true }).click();
  await modelDialog.getByRole("button", { name: "Close", exact: true }).first().click();

  await page.getByRole("button", { name: "Add Employee", exact: true }).click();
  let employeeDialog = page.getByRole("dialog", { name: "Create Employee", exact: true });
  await employeeDialog.getByLabel("First name", { exact: true }).fill("Avery");
  await employeeDialog.getByLabel("Last name", { exact: true }).fill("Morgan");
  await employeeDialog.getByLabel("Email", { exact: true }).fill("avery.morgan@example.test");
  await employeeDialog.getByRole("button", { name: "Skills", exact: true }).click();
  await employeeDialog.getByLabel("Search: Skills", { exact: true }).fill("Leadership");
  await employeeDialog
    .getByRole("button", { name: "Create option “Leadership”", exact: true })
    .click();
  await employeeDialog.locator('[data-demo-id="employee-add-composite-record"]').click();
  await employeeDialog.getByLabel("Certificate *", { exact: true }).fill("First aid");
  await employeeDialog.getByLabel("Expires", { exact: true }).fill("02.03.2031");
  await employeeDialog.locator('[data-demo-id="employee-dialog-submit"]').click();

  await page.getByRole("button", { name: "Add Employee", exact: true }).click();
  employeeDialog = page.getByRole("dialog", { name: "Create Employee", exact: true });
  await employeeDialog.getByRole("button", { name: "Skills", exact: true }).click();
  await expect(employeeDialog.getByText("Leadership", { exact: true })).toBeVisible();
  await employeeDialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await assertLocalRequests();
});

test("@regression @employees @editor edits contextual Employee card formats with live previews and local image overrides", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  const displayState = JSON.parse(await readFile(syntheticStatePath, "utf8")) as OrgToolsState;
  const measuredEmployee = displayState.organization.employees[0];
  if (!measuredEmployee) throw new Error("Synthetic Employee is unavailable.");
  measuredEmployee.username = "studio";
  measuredEmployee.email = "avery.s@example.test";
  await replaceStateFromFile(page, {
    buffer: Buffer.from(JSON.stringify(displayState)),
    mimeType: "application/json",
    name: "employee-display-measurement.json",
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("tab", { name: "Employees", exact: true }).click();

  await page.locator('[data-demo-id="employee-model-button"]').click();
  let modelDialog = page.getByRole("dialog", { name: "Employee model", exact: true });
  await expect(modelDialog.locator('[data-demo-id="employee-model-tab-model"] svg')).toBeVisible();
  await expect(modelDialog.getByText("Employee fields", { exact: true })).toBeVisible();
  await expect(modelDialog.getByText("Unit context fields", { exact: true })).toBeVisible();
  await expect(modelDialog.getByText("Display only", { exact: true })).toBeVisible();
  await modelDialog.getByRole("tab", { name: "Display", exact: true }).click();
  const defaultEmployeesPreview = modelDialog.locator(
    '[data-demo-id="employee-display-employees-preview"]',
  );
  await expect(defaultEmployeesPreview.getByText("Avery Stone", { exact: true })).toHaveCSS(
    "font-weight",
    "600",
  );
  await expect(
    defaultEmployeesPreview.locator("[data-employee-position-assignment]").first(),
  ).toBeVisible();
  await expect(defaultEmployeesPreview.locator("[data-tag-color-surface]").first()).toBeVisible();
  await expect(
    defaultEmployeesPreview.getByText("avery.s@example.test", { exact: true }),
  ).toHaveCount(0);
  await expect(defaultEmployeesPreview.getByText("studio", { exact: true })).toHaveCount(0);

  const defaultEmployeesFormat = modelDialog.locator("#employee-display-employees-format");
  await defaultEmployeesFormat.fill("{username}\n{email}");
  await expect(
    defaultEmployeesPreview.getByText("avery.s@example.test", { exact: true }),
  ).toBeVisible();
  await expect(
    defaultEmployeesPreview.getByRole("link", {
      name: "avery.s@example.test",
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(defaultEmployeesPreview.getByText("studio", { exact: true })).toBeVisible();
  for (const value of ["studio", "avery.s@example.test"]) {
    const renderedValue = defaultEmployeesPreview.getByText(value, { exact: true });
    expect(
      await renderedValue.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const textBounds = range.getBoundingClientRect();
        const lineBounds = element.parentElement?.getBoundingClientRect();
        return {
          completeText: element.textContent,
          fits: lineBounds ? textBounds.right <= lineBounds.right + 0.5 : false,
        };
      }),
    ).toEqual({ completeText: value, fits: true });
  }
  await modelDialog.locator('[data-demo-id="employee-display-employees-reset"]').click();
  await expect(defaultEmployeesFormat).toHaveValue("**{fullName}** {positions} {tags}");
  await expect(
    modelDialog.locator('[data-demo-id="employee-model-tab-display"] svg'),
  ).toBeVisible();
  await expect(modelDialog.getByRole("button", { name: "Save", exact: true })).toHaveCount(0);
  const defaultDisplayFormats = {
    editor: "{fullName}\n{tags}",
    editorExport: "{fullName} {isBoss ? '· Manager' : ''}\n{tags}",
    employees: "**{fullName}** {positions} {tags}",
    units: "**{fullName}** {positions} {tags}",
  } as const;
  for (const key of ["employees", "units", "editor", "editorExport"]) {
    const section = modelDialog.locator(`[data-demo-id="employee-display-${key}"]`);
    await expect(section).toBeVisible();
    await expect(section).toHaveCSS("padding", "0px");
    await expectTransparentBackground(section);
    await expect(
      modelDialog.locator(`[data-demo-id="employee-display-${key}-preview"] article`),
    ).toHaveAccessibleName(/\S/u);
    await expect(modelDialog.locator(`[data-demo-id="employee-display-${key}-preview"]`)).toHaveCSS(
      "border-top-width",
      "1px",
    );
    await expect(
      modelDialog.locator(`[data-demo-id="employee-display-${key}-line-gap"]`),
    ).toHaveValue("5");
    await expect(
      modelDialog.locator(`[data-demo-id="employee-display-${key}-line-gap"]`),
    ).toHaveAttribute("type", "number");
    await expect(
      modelDialog.locator(`[data-demo-id="employee-display-${key}-reset"]`),
    ).toBeVisible();
    await expect(modelDialog.locator(`[data-demo-id="employee-display-${key}-reset"]`)).toHaveCSS(
      "font-weight",
      "400",
    );
    const formatInput = modelDialog.locator(`#employee-display-${key}-format`);
    await formatInput.fill("@full");
    await expect(section.locator('[data-demo-id="template-token-suggestions"]')).toContainText(
      "{fullName}",
    );
    await formatInput.press("Enter");
    await expect(formatInput).toHaveValue("{fullName}");
    await formatInput.fill("Rich text");
    await formatInput.evaluate((element) => {
      const textarea = element as HTMLTextAreaElement;
      textarea.focus();
      textarea.setSelectionRange(0, 4);
    });
    await formatInput.press("Shift+ArrowRight");
    await expect(section.locator('[data-demo-id="template-markdown-tools"]')).toBeVisible();
    await page.keyboard.press("Escape");
    await modelDialog.getByRole("tab", { name: "Display", exact: true }).click();
    await modelDialog.locator(`[data-demo-id="employee-display-${key}-reset"]`).click();
    await expect(formatInput).toHaveValue(
      defaultDisplayFormats[key as keyof typeof defaultDisplayFormats],
    );
  }

  const employeesGapInput = modelDialog.locator(
    '[data-demo-id="employee-display-employees-line-gap"]',
  );
  const employeesPreviewContent = modelDialog.locator(
    '[data-demo-id="employee-display-employees-preview"] [data-employee-display-content]',
  );
  await modelDialog.locator("#employee-display-employees-format").fill("{fullName}");
  await employeesGapInput.fill("0");
  const oneLineHeightAtZero = await employeesPreviewContent.evaluate(
    (element) => element.getBoundingClientRect().height,
  );
  await employeesGapInput.fill("24");
  const oneLineHeightAtTwentyFour = await employeesPreviewContent.evaluate(
    (element) => element.getBoundingClientRect().height,
  );
  expect(oneLineHeightAtTwentyFour).toBe(oneLineHeightAtZero);
  await modelDialog.locator('[data-demo-id="employee-display-employees-reset"]').click();
  await employeesGapInput.fill("4");

  const employeesFormat = modelDialog.locator("#employee-display-employees-format");
  await employeesFormat.fill("{fullName}\n\nDraft only");
  await modelDialog.locator('[data-demo-id="employee-display-employees-line-gap"]').fill("12");
  await expect(
    modelDialog.locator('[data-demo-id="employee-display-employees-preview"]'),
  ).toContainText("Draft only");
  const previewBlocks = modelDialog.locator(
    '[data-demo-id="employee-display-employees-preview"] [data-employee-display-content] > span',
  );
  await expect(previewBlocks).toHaveCount(3);
  await expect(previewBlocks.nth(1).locator("[data-employee-display-visual-line]")).toHaveAttribute(
    "data-employee-display-blank",
    "true",
  );
  const previewGeometry = await previewBlocks.evaluateAll((blocks) =>
    blocks.map((block) => {
      const bounds = block.getBoundingClientRect();
      return { height: bounds.height, y: bounds.y };
    }),
  );
  expect(previewGeometry[1]?.y).toBe(
    (previewGeometry[0]?.y ?? 0) + (previewGeometry[0]?.height ?? 0) + 12,
  );
  expect(previewGeometry[2]?.y).toBe(
    (previewGeometry[1]?.y ?? 0) + (previewGeometry[1]?.height ?? 0) + 12,
  );
  expect(
    await previewBlocks
      .nth(0)
      .locator("[data-employee-display-visual-line]")
      .evaluate((element) => getComputedStyle(element).fontWeight),
  ).toBe(
    await previewBlocks
      .nth(1)
      .locator("[data-employee-display-visual-line]")
      .evaluate((element) => getComputedStyle(element).fontWeight),
  );

  await employeesFormat.fill("Avery Draft");
  await employeesFormat.evaluate((element) => {
    const textarea = element as HTMLTextAreaElement;
    textarea.focus();
    textarea.setSelectionRange(0, 4);
  });
  await employeesFormat.press("Shift+ArrowRight");
  const markdownTools = modelDialog
    .locator('[data-demo-id="employee-display-employees"]')
    .locator('[data-demo-id="template-markdown-tools"]');
  await expect(markdownTools).toBeVisible();
  await markdownTools.getByRole("button", { name: "Bold", exact: true }).click();
  await expect(employeesFormat).toHaveValue("**Avery** Draft");
  await markdownTools.getByRole("button", { name: "Link", exact: true }).click();
  const linkEditor = markdownTools.locator('[data-demo-id="template-link-editor"]');
  const linkUrl = linkEditor.getByLabel("Link URL", { exact: true });
  await linkUrl.fill("javascript:alert(1)");
  await linkEditor.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(linkEditor.getByRole("alert")).toBeVisible();
  await expect(employeesFormat).toHaveValue("**Avery** Draft");
  await linkUrl.fill("https://example.test/people/avery");
  await linkEditor.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(employeesFormat).toHaveValue("**[Avery](https://example.test/people/avery)** Draft");
  await markdownTools.getByRole("button", { name: "Link", exact: true }).click();
  await linkEditor.getByLabel("Link URL", { exact: true }).fill("mailto:avery@example.test");
  await linkEditor.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(employeesFormat).toHaveValue("**[Avery](mailto:avery@example.test)** Draft");
  await markdownTools.getByRole("button", { name: "Link", exact: true }).click();
  await linkEditor.getByRole("button", { name: "Remove link", exact: true }).click();
  await expect(employeesFormat).toHaveValue("**Avery** Draft");
  await markdownTools.getByRole("button", { name: "Bold", exact: true }).focus();
  await page.keyboard.press("Escape");
  await expect(markdownTools).toBeHidden();
  await employeesFormat.evaluate((element) => {
    const textarea = element as HTMLTextAreaElement;
    textarea.focus();
    textarea.setSelectionRange(2, 6);
  });
  await employeesFormat.press("Shift+ArrowRight");
  await expect(markdownTools).toBeVisible();
  await modelDialog.locator('[data-demo-id="employee-model-tab-display"]').click();
  await expect(markdownTools).toBeHidden();
  await modelDialog.getByRole("button", { name: "Close", exact: true }).first().click();

  await page.locator('[data-demo-id="employee-model-button"]').click();
  modelDialog = page.getByRole("dialog", { name: "Employee model", exact: true });
  await modelDialog.getByRole("tab", { name: "Display", exact: true }).click();
  await expect(modelDialog.locator("#employee-display-employees-format")).toHaveValue(
    "**Avery** Draft",
  );
  await expect(
    modelDialog.locator('[data-demo-id="employee-display-employees-line-gap"]'),
  ).toHaveValue("12");
  const employeesLineGap = modelDialog.locator(
    '[data-demo-id="employee-display-employees-line-gap"]',
  );
  await employeesLineGap.fill("");
  await expect(
    modelDialog.locator(
      '[data-demo-id="employee-display-employees-preview"] [data-employee-display-content]',
    ),
  ).toHaveAttribute("data-employee-display-line-gap", "12");
  await employeesLineGap.blur();
  await expect(employeesLineGap).toHaveValue("12");
  await employeesLineGap.fill("30");
  await employeesLineGap.press("Enter");
  await expect(employeesLineGap).toHaveValue("24");
  await employeesLineGap.fill("12");

  const displayEmployeesFormat = modelDialog.locator("#employee-display-employees-format");
  await displayEmployeesFormat.fill("@positions");
  const suggestions = modelDialog.locator('[data-demo-id="template-token-suggestions"]');
  await expect(suggestions).toContainText("{positions}");
  await displayEmployeesFormat.fill("@unit");
  await expect(suggestions).toContainText("{unitId}");
  await expect(suggestions).toContainText("{unitName}");
  await displayEmployeesFormat.fill("@dep");
  await expect(suggestions).toContainText("{department}");
  await displayEmployeesFormat.press("Enter");
  await expect(displayEmployeesFormat).toHaveValue("{department}");
  await modelDialog.locator('[data-demo-id="employee-display-employees-reset"]').click();
  await expect(displayEmployeesFormat).toHaveValue(defaultDisplayFormats.employees);
  await expect(employeesLineGap).toHaveValue("12");

  await modelDialog
    .locator("#employee-display-employees-format")
    .fill(
      "**{fullName}** · [{email}](mailto:{email})\n{profileUrl}\n[Directory](https://example.test/directory)\nEmployee card\n{positions}\n{tags}",
    );
  await modelDialog
    .locator("#employee-display-units-format")
    .fill("{fullName}\n{position}\n{unitName}\n{positions}\nUnit card");
  await modelDialog
    .locator("#employee-display-editor-format")
    .fill("_{fullName}_\n{positions}\n{tags}\n[Editor card](https://example.test/editor)");
  const imageFormat = "{fullName} {isBoss ? '· Manager' : ''}\n{positions}\n{tags}\n`Export card`";
  await modelDialog.locator("#employee-display-editorExport-format").fill(imageFormat);
  await modelDialog.locator('[data-demo-id="employee-display-employees-line-gap"]').fill("12");
  await modelDialog.locator('[data-demo-id="employee-display-units-line-gap"]').fill("6");
  await modelDialog.locator('[data-demo-id="employee-display-editor-line-gap"]').fill("8");
  await modelDialog.locator('[data-demo-id="employee-display-editorExport-line-gap"]').fill("10");
  for (const [key, expectedGap] of [
    ["employees", 12],
    ["units", 6],
    ["editor", 8],
    ["editorExport", 10],
  ] as const) {
    const content = modelDialog.locator(
      `[data-demo-id="employee-display-${key}-preview"] [data-employee-display-content]`,
    );
    await expect(content).toHaveCSS("display", "flex");
    await expect(content).toHaveCSS("flex-direction", "column");
    await expect(content).toHaveCSS("row-gap", `${expectedGap}px`);
    const blockGeometry = await content
      .locator(":scope > [data-employee-display-block]")
      .evaluateAll((blocks) =>
        blocks.map((block) => {
          const bounds = block.getBoundingClientRect();
          return { bottom: bounds.bottom, top: bounds.top };
        }),
      );
    expect(blockGeometry.length).toBeGreaterThan(1);
    for (let index = 1; index < blockGeometry.length; index += 1) {
      expect(
        (blockGeometry[index]?.top ?? 0) - (blockGeometry[index - 1]?.bottom ?? 0),
      ).toBeCloseTo(expectedGap, 0);
    }
  }
  await expect(
    modelDialog
      .locator('[data-demo-id="employee-display-employees-preview"] [data-tag-color-surface]')
      .first(),
  ).toBeVisible();
  const previewTagSurfaces = modelDialog.locator(
    '[data-demo-id="employee-display-employees-preview"] [data-tag-color-surface]',
  );
  expect(
    await previewTagSurfaces.first().evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        borderRadius: style.borderRadius,
        fontSize: style.fontSize,
        lineHeight: style.lineHeight,
        paddingBottom: style.paddingBottom,
        paddingLeft: style.paddingLeft,
        paddingRight: style.paddingRight,
        paddingTop: style.paddingTop,
      };
    }),
  ).toEqual({
    borderRadius: "6px",
    fontSize: "11px",
    lineHeight: "16px",
    paddingBottom: "2px",
    paddingLeft: "8px",
    paddingRight: "8px",
    paddingTop: "2px",
  });
  const previewTagGeometry = await previewTagSurfaces.evaluateAll((elements) =>
    elements.map((element) => {
      const bounds = element.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(element);
      const content = range.getBoundingClientRect();
      return {
        bottom: bounds.bottom,
        left: bounds.left,
        right: bounds.right,
        rightInset: bounds.right - content.right,
        top: bounds.top,
      };
    }),
  );
  expect(previewTagGeometry[0]?.rightInset).toBeCloseTo(8, 0);
  if (previewTagGeometry.length > 1) {
    const first = previewTagGeometry[0];
    const second = previewTagGeometry[1];
    if (first && second) {
      const gap =
        Math.abs(second.top - first.top) < 1
          ? second.left - first.right
          : second.top - first.bottom;
      expect(gap).toBeCloseTo(6, 0);
    }
  }
  await expect(
    modelDialog.locator(
      '[data-demo-id="employee-display-units-preview"] [data-employee-position-assignment]',
    ),
  ).toBeVisible();
  await modelDialog.getByRole("button", { name: "Close", exact: true }).first().click();

  const employeeCard = page.locator('[data-demo-id="employees-list"] article').first();
  await expect(employeeCard).toContainText("Employee card");
  await expect(employeeCard.locator("[data-employee-display-content]")).toHaveAttribute(
    "data-employee-display-line-gap",
    "12",
  );
  await expect(employeeCard.locator("[data-employee-display-content]")).toHaveCSS(
    "row-gap",
    "12px",
  );
  await expect(employeeCard).toHaveAccessibleName(/\S/u);
  await expect(employeeCard.getByRole("link", { name: "Avery Stone", exact: true })).toHaveCount(0);
  await expect(
    employeeCard.getByRole("link", { name: "avery.s@example.test", exact: true }),
  ).toHaveAttribute("href", "mailto:avery.s@example.test");
  await expect(
    employeeCard.getByText("https://example.test/profiles/avery-stone", { exact: true }),
  ).toBeVisible();
  await expect(
    employeeCard.getByRole("link", {
      name: "https://example.test/profiles/avery-stone",
      exact: true,
    }),
  ).toHaveCount(0);
  const directoryLink = employeeCard.getByRole("link", { name: "Directory", exact: true });
  await expect(directoryLink).toHaveAttribute("href", "https://example.test/directory");
  await expect(directoryLink).toHaveAttribute("referrerpolicy", "no-referrer");
  await expect(directoryLink).toHaveAttribute("rel", "noopener noreferrer");
  await expect(employeeCard.locator('[data-employee-markdown-link="interactive"]')).toHaveCount(2);
  await expect(employeeCard.getByRole("button", { name: "Product", exact: true })).toBeVisible();
  await expect(employeeCard.locator("[data-tag-color-surface]").first()).toBeVisible();
  await page.locator('[data-demo-id="employees-search"]').getByRole("searchbox").fill("Avery");
  await expect(employeeCard.locator("mark").first()).toHaveText("Avery");
  await page.locator('[data-demo-id="employees-search"]').getByRole("searchbox").fill("");
  await page.getByRole("tab", { name: "Units", exact: true }).click();
  await page
    .locator('[data-demo-id="unit-tree-item"]')
    .filter({ hasText: "Product" })
    .first()
    .click();
  await expect(page.locator('[data-demo-id="unit-employee-card"]').first()).toContainText(
    "Unit card",
  );
  await expect(
    page
      .locator('[data-demo-id="unit-employee-card"]')
      .first()
      .locator("[data-employee-position-assignment]"),
  ).toBeVisible();
  await expect(
    page
      .locator('[data-demo-id="unit-employee-card"]')
      .first()
      .locator("[data-employee-display-content]"),
  ).toHaveCSS("row-gap", "6px");
  await expect(
    page.locator('[data-demo-id="unit-employee-card"]').first().getByRole("button", {
      name: "Product",
      exact: true,
    }),
  ).toHaveCount(1);

  await page.getByRole("tab", { name: "Editor", exact: true }).click();
  const editorRow = page.locator("[data-org-editor-employee-row]").first();
  await expect(editorRow).toContainText("Editor card");
  await expect(editorRow.locator('[data-employee-markdown-link="inert"]')).toBeVisible();
  await expect(editorRow.locator("a")).toHaveCount(0);
  await expect(editorRow.getByRole("button", { name: "Product", exact: true })).toHaveCount(0);
  await expect(editorRow.locator("[data-employee-display-content]")).toHaveCSS("row-gap", "8px");
  const editorTagSurface = editorRow.locator("[data-tag-color-surface]").first();
  await expect(editorTagSurface).toBeVisible();
  expect(
    await editorTagSurface.evaluate((element) => {
      const style = getComputedStyle(element);
      return [
        style.fontSize,
        style.lineHeight,
        style.paddingLeft,
        style.paddingRight,
        style.paddingTop,
        style.paddingBottom,
        style.borderRadius,
      ];
    }),
  ).toEqual(["11px", "16px", "8px", "8px", "2px", "2px", "6px"]);
  const footerTagSurface = page
    .locator("[data-org-editor-unit-tag-footer] [data-tag-label]")
    .first();
  await expect(footerTagSurface).toBeVisible();
  expect(
    await footerTagSurface.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(element);
      return bounds.right - range.getBoundingClientRect().right;
    }),
  ).toBeCloseTo(8, 0);
  expect(
    await editorRow.evaluate((element) => element.getBoundingClientRect().height),
  ).toBeGreaterThan(48);
  await page.evaluate(() => {
    const paintedText: string[] = [];
    const originalFillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, maxWidth) {
      paintedText.push(String(text));
      if (maxWidth === undefined) return originalFillText.call(this, text, x, y);
      return originalFillText.call(this, text, x, y, maxWidth);
    };
    (
      window as typeof window & { __employeeDisplayPaintedText?: string[] }
    ).__employeeDisplayPaintedText = paintedText;
  });
  await page.locator('[data-demo-id="org-editor-view-image-export-action"]').click();
  const imageDialog = page.getByRole("dialog", { name: "Export View image", exact: true });
  const viewImageEmployeeFormat = imageDialog.getByLabel("Employee format", { exact: true });
  await expect(viewImageEmployeeFormat).toHaveValue(imageFormat);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as typeof window & { __employeeDisplayPaintedText?: string[] })
            .__employeeDisplayPaintedText ?? [],
      ),
    )
    .toEqual(expect.arrayContaining(["Product Lead", "Design", "Export card"]));
  await viewImageEmployeeFormat.fill("@full");
  await expect(imageDialog.locator('[data-demo-id="template-token-suggestions"]')).toContainText(
    "{fullName}",
  );
  await viewImageEmployeeFormat.press("Enter");
  await expect(viewImageEmployeeFormat).toHaveValue("{fullName}");
  await viewImageEmployeeFormat.fill("View image");
  await viewImageEmployeeFormat.evaluate((element) => {
    const textarea = element as HTMLTextAreaElement;
    textarea.focus();
    textarea.setSelectionRange(0, 4);
  });
  await viewImageEmployeeFormat.press("Shift+ArrowRight");
  await expect(imageDialog.locator('[data-demo-id="template-markdown-tools"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await viewImageEmployeeFormat.fill("{fullName}\nLocal image");
  await expect(imageDialog.locator('[data-demo-id="org-editor-view-image-preview"]')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        (
          (window as typeof window & { __employeeDisplayPaintedText?: string[] })
            .__employeeDisplayPaintedText ?? []
        ).includes("Local image"),
      ),
    )
    .toBe(true);
  await imageDialog.getByRole("button", { name: "Close", exact: true }).click();

  await page
    .locator('fieldset[aria-label="Canvas Unit Product"]')
    .click({ button: "right", position: { x: 20, y: 20 } });
  await page.locator('[data-demo-id="org-editor-export-action"]').click();
  const scopedImageDialog = page.getByRole("dialog", { name: "Export", exact: true });
  const scopedImageEmployeeFormat = scopedImageDialog.getByLabel("Employee format", {
    exact: true,
  });
  await expect(scopedImageEmployeeFormat).toHaveValue(imageFormat);
  await expect(scopedImageDialog.getByRole("button", { name: /^\{/u })).toHaveCount(0);
  await scopedImageEmployeeFormat.fill("@full");
  await expect(
    scopedImageDialog.locator('[data-demo-id="template-token-suggestions"]'),
  ).toContainText("{fullName}");
  await scopedImageEmployeeFormat.press("Enter");
  await expect(scopedImageEmployeeFormat).toHaveValue("{fullName}");
  await scopedImageEmployeeFormat.fill("Scoped image");
  await scopedImageEmployeeFormat.evaluate((element) => {
    const textarea = element as HTMLTextAreaElement;
    textarea.focus();
    textarea.setSelectionRange(0, 6);
  });
  await scopedImageEmployeeFormat.press("Shift+ArrowRight");
  await expect(scopedImageDialog.locator('[data-demo-id="template-markdown-tools"]')).toBeVisible();
  await scopedImageDialog.getByRole("button", { name: "Close", exact: true }).click();

  await page.getByRole("tab", { name: "Employees", exact: true }).click();
  await page.locator('[data-demo-id="employee-tags-button"]').click();
  const tagDialog = page.getByRole("dialog", { name: "Tags", exact: true });
  await tagDialog.locator('[data-demo-id="tag-catalog-view-employees"]').first().click();
  const tagEmployeesList = page.locator('[data-demo-id="tag-employees-list"]');
  await expect(tagEmployeesList).toContainText("Employee card");
  await expect(tagEmployeesList.getByRole("button", { name: "Product", exact: true })).toHaveCount(
    0,
  );
  await page
    .getByRole("dialog", { name: /Employees with Tag/u })
    .getByRole("button", { name: "Close", exact: true })
    .first()
    .click();
  await tagDialog.getByRole("button", { name: "Close", exact: true }).first().click();

  await page.locator('[data-demo-id="employee-model-button"]').click();
  modelDialog = page.getByRole("dialog", { name: "Employee model", exact: true });
  await modelDialog.getByRole("tab", { name: "Display", exact: true }).click();
  await expect(modelDialog.locator("#employee-display-editorExport-format")).toHaveValue(
    imageFormat,
  );
  await modelDialog.getByRole("button", { name: "Close", exact: true }).first().click();
  await page.reload();
  await page.getByRole("tab", { name: "Employees", exact: true }).click();
  await expect(page.locator('[data-demo-id="employees-list"] article').first()).toContainText(
    "Employee card",
  );
  await assertLocalRequests();
});

test("@regression @state atomically opens a complete synthetic state", async ({ page }) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await replaceWithSyntheticState(page);

  await expect(page.getByText("Platform", { exact: true }).first()).toBeVisible();
  await page.getByRole("tab", { name: "Units", exact: true }).click();
  await expect(page.locator('[data-demo-id="units-tree-panel"]')).toHaveCSS(
    "border-right-width",
    "0px",
  );
  await expect(page.locator('[data-demo-id="units-tree-header"]')).toHaveCount(1);
  await expect(
    page.locator('[data-demo-id="units-tree-header"]').getByRole("searchbox"),
  ).toBeVisible();
  await expectNoHorizontalRule(page.locator('[data-demo-id="units-employee-header"]'));
  const firstUnitRow = page.locator('[data-demo-id="unit-tree-item"]').first();
  await expect(firstUnitRow).toHaveCSS("border-width", "0px");
  await expectTransparentBackground(page.locator('[data-demo-id="unit-tree-item"]').nth(1));
  const unitsSurface = page.locator('[data-demo-id="units-surface"]');
  await expectFlatWorkflowContent(unitsSurface);
  await expectContainedBy(unitsSurface, page.locator('[data-demo-id="units-tree-panel"]'));
  await expectContainedBy(unitsSurface, page.locator('[data-demo-id="units-employee-panel"]'));
  const [treeHeaderBox, firstUnitBox] = await Promise.all([
    page.locator('[data-demo-id="units-tree-header"]').boundingBox(),
    firstUnitRow.boundingBox(),
  ]);
  expect(treeHeaderBox).not.toBeNull();
  expect(firstUnitBox).not.toBeNull();
  expect(
    (firstUnitBox?.y ?? 0) - ((treeHeaderBox?.y ?? 0) + (treeHeaderBox?.height ?? 0)),
  ).toBeLessThanOrEqual(16);

  const unitEmployeeSearch = page.locator('[data-demo-id="units-employee-search"]');
  const unitTreeSearch = page.locator('[data-demo-id="units-tree-header"]').getByRole("searchbox");
  const unitBreadcrumbs = page.locator('[data-demo-id="units-selected-path"]');
  const unitEmployeeAvatar = page.locator('[data-demo-id="unit-employee-card"] > span').first();
  const [unitSearchBox, breadcrumbsBox, employeeAvatarBox] = await Promise.all([
    unitEmployeeSearch.boundingBox(),
    unitBreadcrumbs.boundingBox(),
    unitEmployeeAvatar.boundingBox(),
  ]);
  expect(unitSearchBox).not.toBeNull();
  expect(breadcrumbsBox).not.toBeNull();
  expect(employeeAvatarBox).not.toBeNull();
  expect((await unitTreeSearch.boundingBox())?.y).toBeCloseTo(unitSearchBox?.y ?? 0, 0);
  const [treePanelBox, employeePanelBox] = await Promise.all([
    page.locator('[data-demo-id="units-tree-panel"]').boundingBox(),
    page.locator('[data-demo-id="units-employee-panel"]').boundingBox(),
  ]);
  expect(treePanelBox?.width).toBeCloseTo(employeePanelBox?.width ?? 0, 0);
  expect(Math.abs((unitSearchBox?.x ?? 0) - (employeeAvatarBox?.x ?? 0))).toBeLessThanOrEqual(1);
  expect(Math.abs((breadcrumbsBox?.x ?? 0) - (employeeAvatarBox?.x ?? 0))).toBeLessThanOrEqual(1);
  await expect(page.getByText("Direct Employees", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Employees in descendant Units", { exact: true })).toHaveCount(0);
  const unitSummary = page.locator('[data-demo-id="units-employee-summary"]');
  await expect(unitSummary).toContainText(/\d+ Employees/u);
  const unitRosterRows = page.locator(
    '[data-demo-id="units-employee-cards"] [data-employee-list-track] > [data-index]',
  );
  await expect(unitRosterRows).toHaveCount(4);
  await expect(unitRosterRows.locator('[data-demo-id="unit-employee-card"]')).toHaveCount(4);
  await expect(unitRosterRows.first().locator("[data-employee-card-actions] button")).toHaveCount(
    3,
  );
  const [unitSummaryBox, unitSearchControlBox] = await Promise.all([
    unitSummary.boundingBox(),
    unitEmployeeSearch.boundingBox(),
  ]);
  expect(unitSummaryBox).not.toBeNull();
  expect(unitSearchControlBox).not.toBeNull();
  expect(unitSummaryBox?.y ?? 0).toBeGreaterThanOrEqual(
    (unitSearchControlBox?.y ?? 0) + (unitSearchControlBox?.height ?? 0),
  );
  expect(unitSummaryBox?.x).toBeCloseTo(unitSearchControlBox?.x ?? 0, 0);
  await unitEmployeeSearch.getByRole("searchbox").fill("Avery");
  await expect(page.locator('[data-demo-id="units-employee-match-count"]')).toContainText(
    "1 match",
  );
  await expect(page.locator('[data-demo-id="unit-employee-card"]')).toHaveCount(1);
  await unitEmployeeSearch.getByRole("searchbox").fill("");
  await expect(page.locator('[data-demo-id="units-employee-match-count"]')).toHaveCount(0);

  await page.getByRole("tab", { name: "Download", exact: true }).click();
  await expect(page.locator('[data-demo-id="export-source-panel"]')).toHaveCSS(
    "border-right-width",
    "0px",
  );
  await expectTonalTabGroup(page.locator('[data-demo-id="export-source-tabs"]'));
  const exportSurface = page.locator('[data-demo-id="export-surface"]');
  await expectFlatWorkflowContent(exportSurface);
  await expectContainedBy(exportSurface, page.locator('[data-demo-id="export-selection-grid"]'));
  await assertLocalRequests();
});

test("@regression @employees shows reactive total and filtered Employee counts", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Employees", exact: true }).click();

  await expect(page.locator('[data-demo-id="employees-header"]')).toHaveCSS(
    "border-bottom-width",
    "1px",
  );

  const employeesSurface = page.locator('[data-demo-id="employees-surface"]');
  await expectFlatWorkflowContent(employeesSurface);
  await expectContainedBy(employeesSurface, page.locator('[data-demo-id="employees-header"]'));
  await expectContainedBy(employeesSurface, page.locator('[data-demo-id="employees-list"]'));

  const summary = page.locator('[data-demo-id="employees-summary"]');
  const search = page.locator('[data-demo-id="employees-search"]');
  await expect(
    page.locator('[data-demo-id="employees-header"]').getByText("Employees", { exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('[data-demo-id="employees-total-count"]')).toHaveText("4 Employees");
  await expect(page.locator('[data-demo-id="employees-match-count"]')).toHaveCount(0);
  const searchBox = await search.boundingBox();
  const summaryBox = await summary.boundingBox();
  expect(searchBox).not.toBeNull();
  expect(summaryBox).not.toBeNull();
  expect(summaryBox?.y ?? 0).toBeGreaterThanOrEqual((searchBox?.y ?? 0) + (searchBox?.height ?? 0));
  expect(Math.abs((summaryBox?.x ?? 0) - (searchBox?.x ?? 0))).toBeLessThanOrEqual(4);

  const employeeCards = page.locator('[data-demo-id="employees-list"] article');
  await expect(employeeCards).toHaveCount(4);
  const firstCardStyle = await employeeCards.first().evaluate((element) => {
    const style = window.getComputedStyle(element);
    return { borderRadius: style.borderRadius };
  });
  expect(firstCardStyle.borderRadius).toBe("0px");
  const firstTwoCardRects = await employeeCards.evaluateAll((cards) =>
    cards.slice(0, 2).map((card) => {
      const rect = card.getBoundingClientRect();
      return { bottom: rect.bottom, top: rect.top };
    }),
  );
  const cardGap = (firstTwoCardRects[1]?.top ?? 0) - (firstTwoCardRects[0]?.bottom ?? 0);
  expect(cardGap).toBeGreaterThanOrEqual(0);
  expect(cardGap).toBeLessThanOrEqual(1);
  expect(
    await getBackgroundColor(
      page.locator('[data-demo-id="employees-list"] [data-employee-list-track]'),
    ),
  ).toBe(await getBackgroundColor(employeeCards.first()));

  await search.getByRole("searchbox").fill("Avery");
  await expect(page.locator('[data-demo-id="employees-total-count"]')).toHaveText("4 Employees");
  await expect(page.locator('[data-demo-id="employees-match-count"]')).toHaveText("· 1 match");
  await search.getByRole("searchbox").fill("");
  await expect(page.locator('[data-demo-id="employees-match-count"]')).toHaveCount(0);

  await page.locator('[data-demo-id="employees-position-filter"]').click();
  const filterPopover = page.locator('[data-demo-id="employees-position-popover"]');
  await filterPopover.getByRole("button", { name: "Gender", exact: true }).click();
  await filterPopover.getByRole("checkbox", { name: "Gender: Female", exact: true }).click();
  await expect(page.locator('[data-demo-id="employees-match-count"]')).toHaveText("· 2 matches");
  await expect(page.locator('[data-demo-id="employees-list"]')).toContainText("Riley Chen");
  await filterPopover.getByRole("button", { name: "Clear all", exact: true }).click();
  await expect(page.locator('[data-demo-id="employees-match-count"]')).toHaveCount(0);

  await filterPopover.getByRole("button", { name: "Tags", exact: true }).click();
  const withoutTags = filterPopover.getByRole("checkbox", {
    name: "Tags: Without tags",
    exact: true,
  });
  const selectAllTags = filterPopover.locator('[data-demo-id="employee-tag-filter-select-all"]');
  const deselectAllTags = filterPopover.locator(
    '[data-demo-id="employee-tag-filter-deselect-all"]',
  );
  const tagSearch = filterPopover.locator('[data-demo-id="employee-tag-filter-search"]');
  await expect(selectAllTags).toBeEnabled();
  await expect(deselectAllTags).toBeDisabled();
  await withoutTags.click();
  await tagSearch.fill("Design");
  await selectAllTags.click();
  await expect(selectAllTags).toBeDisabled();
  await expect(deselectAllTags).toBeEnabled();
  await expect(withoutTags).toBeChecked();
  await tagSearch.fill("");
  await expect(selectAllTags).toBeEnabled();
  await selectAllTags.click();
  await expect(filterPopover.locator('[data-filter-section="Tags"]')).toContainText("13");
  await tagSearch.fill("Design");
  await deselectAllTags.click();
  await expect(selectAllTags).toBeEnabled();
  await expect(deselectAllTags).toBeDisabled();
  await expect(withoutTags).toBeChecked();
  await tagSearch.fill("");
  await expect(deselectAllTags).toBeEnabled();
  await deselectAllTags.click();
  await withoutTags.click();
  await page.keyboard.press("Escape");
  await page.locator('[data-demo-id="employees-position-filter"]').click();
  await expect(tagSearch).toHaveValue("");
  await page.keyboard.press("Escape");

  await page.locator('[data-demo-id="employee-create-button"]').click();
  const createDialog = page.getByRole("dialog", { name: "Create Employee" });
  await expect(createDialog.locator('[data-slot="dialog-header"]')).toHaveCSS(
    "border-bottom-width",
    "1px",
  );
  await expect(createDialog.locator('[data-slot="dialog-footer"]')).toHaveCSS(
    "border-top-width",
    "1px",
  );
  await expect(
    createDialog.getByText("The Employee is stored only in this in-memory workspace.", {
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    createDialog.getByText(
      "PNG, JPEG, or WebP, up to 25 MiB and 40 megapixels. The saved avatar is a 512 × 512 WebP embedded in the workspace.",
      { exact: true },
    ),
  ).toHaveCount(0);
  await createDialog.getByLabel("First name", { exact: true }).fill("Taylor");
  await createDialog.getByLabel("Last name", { exact: true }).fill("Tester");
  const genderSwitcher = createDialog.locator('[data-demo-id="employee-gender"]');
  const unspecifiedGender = genderSwitcher.getByRole("radio", { name: "Not specified" });
  await expect(unspecifiedGender).toBeChecked();
  await unspecifiedGender.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(genderSwitcher.getByRole("radio", { name: "Female" })).toBeChecked();
  await createDialog.getByRole("combobox", { name: "Day", exact: true }).click();
  await page.getByRole("option", { name: "12", exact: true }).click();
  await createDialog.getByRole("combobox", { name: "Month", exact: true }).click();
  await page.getByRole("option", { name: "March", exact: true }).click();
  await createDialog.getByRole("combobox", { name: "Year", exact: true }).click();
  await page.getByRole("option", { name: "Unknown year", exact: true }).click();
  await createDialog.getByLabel("Department *", { exact: true }).fill("Quality");
  await createDialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.locator('[data-demo-id="employees-total-count"]')).toHaveText("5 Employees");

  const createdEmployee = page.locator("article").filter({ hasText: "Taylor Tester" });
  await createdEmployee.getByRole("button", { name: "Edit", exact: true }).click();
  const editDialog = page.getByRole("dialog", { name: "Edit Employee" });
  await expect(editDialog.getByRole("radio", { name: "Female" })).toBeChecked();
  await expect(editDialog.getByRole("combobox", { name: "Day", exact: true })).toContainText("12");
  await expect(editDialog.getByRole("combobox", { name: "Month", exact: true })).toContainText(
    "March",
  );
  await expect(editDialog.getByRole("combobox", { name: "Year", exact: true })).toContainText(
    "Unknown year",
  );
  await editDialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await createdEmployee.getByRole("button", { name: "Delete", exact: true }).click();
  const deleteDialog = page.getByRole("alertdialog");
  await expect(deleteDialog.locator('[data-slot="alert-dialog-header"]')).toHaveCSS(
    "border-bottom-width",
    "1px",
  );
  await expect(deleteDialog.locator('[data-slot="alert-dialog-footer"]')).toHaveCSS(
    "border-top-width",
    "1px",
  );
  await page.locator('[data-demo-id="confirm-delete-employee"]').click();
  await expect(page.locator('[data-demo-id="employees-total-count"]')).toHaveText("4 Employees");
  await assertLocalRequests();
});

test("@regression @editor keeps tools and canvas search inside a narrow workspace", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await page.locator('[data-demo-id="tab-org-editor"]').click();
  const canvas = page.locator('[data-demo-id="org-editor-canvas"]');
  const top = page.locator('[data-demo-id="org-editor-actions"]');
  const input = page.locator('[data-demo-id="org-editor-search-input"]');
  for (const width of [390, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    if (width === 1024) await page.locator('[data-demo-id="sidebar-toggle"]').click();
    await page.locator('[data-demo-id="org-editor-search-button"]').click();
    await input.fill("Product");
    await expect(input).toBeVisible();
    await expectContainedBy(canvas, top);
    await expectContainedBy(canvas, input);
    for (const id of [
      "org-editor-view-actions",
      "org-editor-search-results",
      "org-editor-viewport-actions",
      "org-editor-canvas-tool-actions",
    ]) {
      const group = page.locator(`[data-demo-id="${id}"]`);
      await expect(group).toBeVisible();
      await expectContainedBy(canvas, group);
    }
    const header = await top.boundingBox();
    expect((await input.boundingBox())?.y).toBeGreaterThanOrEqual(
      (header?.y ?? 0) + (header?.height ?? 0),
    );
    expect(await top.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await page.locator('[data-demo-id="org-editor-search-button"]').click();
  }
});

test("@regression @editor renders split Org Editor controls and reveals search to the left", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Editor", exact: true }).click();

  const canvas = page.locator('[data-demo-id="org-editor-canvas"]');
  const viewActions = page.locator('[data-demo-id="org-editor-view-toolbar"]');
  const historyActions = page.locator('[data-demo-id="org-editor-history-actions"]');
  const topActions = page.locator('[data-demo-id="org-editor-actions"]');
  const viewportActions = page.locator('[data-demo-id="org-editor-viewport-actions"]');
  const viewSurface = page.locator('[data-demo-id="org-editor-view-actions"]');
  const toolSurface = page.locator('[data-demo-id="org-editor-canvas-tool-actions"]');
  const topStyle = await topActions.evaluate((element) => {
    const style = window.getComputedStyle(element);
    return {
      backgroundColor: style.backgroundColor,
      borderRadius: style.borderRadius,
      borderWidth: style.borderWidth,
      boxShadow: style.boxShadow,
      columnGap: style.columnGap,
      padding: style.padding,
    };
  });
  const viewportStyle = await viewportActions.evaluate((element) => {
    const style = window.getComputedStyle(element);
    return {
      backgroundColor: style.backgroundColor,
      borderRadius: style.borderRadius,
      borderWidth: style.borderWidth,
      boxShadow: style.boxShadow,
      columnGap: style.columnGap,
      padding: style.padding,
    };
  });
  expect(topStyle).toMatchObject({
    borderRadius: "12px",
    borderWidth: "0px",
    columnGap: "4px",
    padding: "6px",
  });
  expect(viewportStyle).toMatchObject({
    borderRadius: "12px",
    borderWidth: "0px",
    columnGap: "4px",
    padding: "6px",
  });
  expect(topStyle.boxShadow).not.toBe("none");
  expect(viewportStyle.boxShadow).toBe(topStyle.boxShadow);
  expect(topStyle.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
  expect(viewportStyle.backgroundColor).toBe(topStyle.backgroundColor);
  for (const surface of [viewSurface, topActions, viewportActions, toolSurface]) {
    await expect(surface).toHaveCSS("height", "48px");
    await expect(surface).toHaveCSS("border-width", "0px");
    await expect(surface).toHaveCSS("box-shadow", topStyle.boxShadow);
    await expect(surface).toHaveCSS("border-radius", "12px");
  }
  for (const button of [
    viewSurface.getByRole("button").first(),
    topActions.getByRole("button").first(),
    viewportActions.getByRole("button").first(),
    toolSurface.getByRole("button").first(),
  ]) {
    await expect(button).toHaveCSS("height", "36px");
  }
  const [initialCanvasBox, viewBox, topBox, viewportBox, toolBox] = await Promise.all([
    canvas.boundingBox(),
    viewSurface.boundingBox(),
    topActions.boundingBox(),
    viewportActions.boundingBox(),
    toolSurface.boundingBox(),
  ]);
  expect(viewBox?.x).toBeCloseTo((initialCanvasBox?.x ?? 0) + 12, 0);
  expect((topBox?.x ?? 0) + (topBox?.width ?? 0)).toBeCloseTo(
    (initialCanvasBox?.x ?? 0) + (initialCanvasBox?.width ?? 0) - 12,
    0,
  );
  expect(viewportBox?.x).toBeCloseTo((initialCanvasBox?.x ?? 0) + 12, 0);
  expect((toolBox?.x ?? 0) + (toolBox?.width ?? 0) / 2).toBeCloseTo(
    (initialCanvasBox?.x ?? 0) + (initialCanvasBox?.width ?? 0) / 2,
    0,
  );
  expect(await getBackgroundColor(canvas)).not.toBe("rgba(0, 0, 0, 0)");
  expect(await getBackgroundColor(canvas)).not.toBe(
    await getBackgroundColor(page.locator('[data-demo-id="app-shell"]')),
  );
  await expect(canvas).toHaveAttribute("data-grid-base-size", "24");
  await expect(canvas).toHaveAttribute("data-grid-size", "24");
  expect(Number(await canvas.getAttribute("data-grid-screen-size"))).toBe(24);
  await expect(viewActions).toBeVisible();
  await expect(viewActions.locator('[data-demo-id="org-editor-view-select"]')).toContainText(
    "Units",
  );
  expect(
    await topActions.evaluate(
      (element) => element.firstElementChild?.getAttribute("data-demo-id") ?? null,
    ),
  ).toBe("org-editor-search");
  await expect(historyActions.locator("..")).toHaveAttribute(
    "data-demo-id",
    "org-editor-viewport-actions",
  );
  expect((await viewportActions.boundingBox())?.height).toBeCloseTo(48, 0);
  expect((await historyActions.getByRole("button").first().boundingBox())?.height).toBeCloseTo(
    36,
    0,
  );
  expect(
    new Set(
      await topActions
        .locator("button")
        .evaluateAll((buttons) =>
          buttons.map((button) => window.getComputedStyle(button).borderWidth),
        ),
    ),
  ).toEqual(new Set(["0px"]));

  const editorCommand = page.getByRole("button", { name: "Vertical layout", exact: true });
  const collapseCommand = page.locator('[data-demo-id="org-editor-toggle-all-units-button"]');
  await expect(collapseCommand).toHaveCSS("font-weight", "400");
  await expectIconBeforeText(collapseCommand);
  await collapseCommand.click();
  await expect(collapseCommand).toHaveAccessibleName("Expand all");
  await expectIconBeforeText(collapseCommand);
  await collapseCommand.click();
  await expect(collapseCommand).toHaveAccessibleName("Collapse all");
  await expectIconBeforeText(collapseCommand);
  await expectStableHoverGeometry(editorCommand);
  const editorCommandHover = await getBackgroundPresentation(editorCommand);
  expect(editorCommandHover.background).not.toBe("rgba(0, 0, 0, 0)");
  expect(editorCommandHover.alpha).toBe(1);
  expect(editorCommandHover.opacity).toBe("1");

  const editorUnit = page.locator(
    '[data-org-editor-unit-id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"]',
  );
  const lightUnitResting = await getBackgroundPresentation(editorUnit);
  await expectStableHoverGeometry(editorUnit);
  const lightUnitHover = await getBackgroundPresentation(editorUnit);
  expect(lightUnitHover).toEqual(lightUnitResting);
  expect(lightUnitHover.alpha).toBe(1);
  expect(lightUnitHover.opacity).toBe("1");
  const restingBorderColor = await editorUnit.evaluate(
    (element) => window.getComputedStyle(element).borderColor,
  );
  await editorUnit.click({ position: { x: 72, y: 64 } });
  await expect(editorUnit).toHaveClass(/border-signal/u);
  const selectedUnit = await getBackgroundPresentation(editorUnit);
  expect(selectedUnit).toEqual(lightUnitResting);
  expect(
    await editorUnit.evaluate((element) => window.getComputedStyle(element).borderColor),
  ).not.toBe(restingBorderColor);

  const zoomOutButton = viewportActions.getByRole("button", { name: "Zoom out", exact: true });
  for (let index = 0; index < 5; index += 1) await zoomOutButton.click();
  const adaptiveDocumentGridSize = Number(await canvas.getAttribute("data-grid-size"));
  const adaptiveScreenGridSize = Number(await canvas.getAttribute("data-grid-screen-size"));
  expect(adaptiveDocumentGridSize).toBeGreaterThan(24);
  expect(adaptiveDocumentGridSize % 24).toBe(0);
  expect(adaptiveScreenGridSize).toBeGreaterThanOrEqual(24);
  expect(adaptiveScreenGridSize).toBeLessThanOrEqual(52.8);
  const renderedGridSizes = await canvas.evaluate((element) =>
    window
      .getComputedStyle(element)
      .backgroundSize.split(",")
      .flatMap((layer) => layer.trim().split(" ").map(Number.parseFloat)),
  );
  expect(renderedGridSizes).toHaveLength(2);
  expect(renderedGridSizes.every((size) => Math.abs(size - adaptiveScreenGridSize) <= 0.001)).toBe(
    true,
  );
  await viewportActions.getByRole("button", { name: "Reset zoom", exact: true }).click();
  await expect(
    viewportActions.getByRole("button", { name: "Reset zoom", exact: true }),
  ).toContainText("100%");

  await editorCommand.click();
  expect(
    (
      await canvas.locator("[data-org-editor-unit-id]").evaluateAll((units) =>
        units.map((unit) => {
          const element = unit as HTMLElement;
          return {
            x: Number.parseFloat(element.style.left),
            y: Number.parseFloat(element.style.top),
          };
        }),
      )
    ).every(({ x, y }) => Math.abs(x % 24) === 0 && Math.abs(y % 24) === 0),
  ).toBe(true);
  expect(
    new Set(
      await viewportActions
        .locator("button")
        .evaluateAll((buttons) =>
          buttons.map((button) => window.getComputedStyle(button).borderWidth),
        ),
    ),
  ).toEqual(new Set(["0px"]));

  const canvasBox = await canvas.boundingBox();
  const topActionsBox = await topActions.boundingBox();
  const historyActionsBox = await historyActions.boundingBox();
  const viewActionsBox = await viewActions.boundingBox();
  expect(canvasBox).not.toBeNull();
  expect(topActionsBox).not.toBeNull();
  expect(historyActionsBox).not.toBeNull();
  expect(viewActionsBox).not.toBeNull();
  const sidebar = page.locator('[data-demo-id="app-sidebar"]');
  expect(
    Number.parseInt(
      await sidebar.evaluate((element) => window.getComputedStyle(element).zIndex),
      10,
    ),
  ).toBeGreaterThan(
    Number.parseInt(
      await topActions.evaluate((element) => window.getComputedStyle(element).zIndex),
      10,
    ),
  );
  const compactEditorTab = page.locator('[data-demo-id="tab-org-editor"]');
  await compactEditorTab.hover();
  const compactEditorTooltip = compactEditorTab.getByRole("tooltip");
  await expect(compactEditorTooltip).toHaveCSS("opacity", "1");
  const tooltipBox = await compactEditorTooltip.boundingBox();
  expect(tooltipBox).not.toBeNull();
  expect(tooltipBox?.x ?? -1).toBeGreaterThanOrEqual(0);
  expect((tooltipBox?.x ?? 0) + (tooltipBox?.width ?? 0)).toBeLessThanOrEqual(1280);
  expect(Math.abs((viewActionsBox?.x ?? 0) - (canvasBox?.x ?? 0) - 18)).toBeLessThanOrEqual(1);
  expect(Math.abs((historyActionsBox?.x ?? 0) - (viewActionsBox?.x ?? 0))).toBeLessThanOrEqual(1);
  expect(
    Math.abs(
      (topActionsBox?.x ?? 0) +
        (topActionsBox?.width ?? 0) -
        ((canvasBox?.x ?? 0) + (canvasBox?.width ?? 0)) +
        12,
    ),
  ).toBeLessThanOrEqual(1);

  const searchButton = page.locator('[data-demo-id="org-editor-search-button"]');
  await searchButton.click();
  const searchInput = page.locator('[data-demo-id="org-editor-search-input"]');
  await expect(searchInput).toBeVisible();
  await expect(page.locator('[data-demo-id="org-editor-search-results"]')).toHaveCount(0);
  await expect(page.locator('[data-demo-id="org-editor-search-field"]')).toHaveCSS(
    "width",
    "288px",
  );
  const [buttonBox, inputBox] = await Promise.all([
    searchButton.boundingBox(),
    searchInput.boundingBox(),
  ]);
  expect(buttonBox).not.toBeNull();
  expect(inputBox).not.toBeNull();
  expect((inputBox?.x ?? 0) + (inputBox?.width ?? 0)).toBeLessThanOrEqual((buttonBox?.x ?? 0) + 1);
  await searchInput.fill("Product");
  await expect(page.locator('[data-demo-id="org-editor-search-results"]')).toBeVisible();
  await searchButton.click();
  await expect(searchInput).toBeHidden();
  await expect(page.locator('[data-demo-id="org-editor-search-results"]')).toHaveCount(0);
  await searchButton.click();
  await expect(searchInput).toHaveValue("");
  await expect(page.locator('[data-demo-id="org-editor-search-results"]')).toHaveCount(0);

  const platformUnit = page.locator(
    '[data-org-editor-unit-id="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]',
  );
  await platformUnit.click({ modifiers: ["Control"], position: { x: 72, y: 64 } });
  await expect(editorUnit).toHaveClass(/border-signal/u);
  await expect(platformUnit).toHaveClass(/border-signal/u);

  const tagFooter = editorUnit.locator("[data-org-editor-unit-tag-footer]");
  await expect(tagFooter).toContainText("Design");
  await expect(tagFooter).toContainText("· 2");
  await expect(tagFooter).toHaveCSS("border-width", "0px");
  await expect(tagFooter).toHaveCSS("box-shadow", "none");
  const footerChipMetrics = await tagFooter.locator(":scope > span").evaluateAll((chips) =>
    chips.map((chip) => {
      const label = chip.firstElementChild?.getBoundingClientRect();
      const count = chip.lastElementChild?.getBoundingClientRect();
      const bounds = chip.getBoundingClientRect();
      const style = window.getComputedStyle(chip);
      return {
        labelClientWidth: chip.firstElementChild?.clientWidth ?? 0,
        labelScrollWidth: chip.firstElementChild?.scrollWidth ?? 0,
        leftInset: (label?.left ?? bounds.left) - bounds.left,
        paddingInlineEnd: style.paddingInlineEnd,
        paddingInlineStart: style.paddingInlineStart,
        rightInset: bounds.right - (count?.right ?? bounds.right),
        text: chip.textContent ?? "",
        width: bounds.width,
      };
    }),
  );
  expect(footerChipMetrics.length).toBeGreaterThan(1);
  for (const metric of footerChipMetrics) {
    const context = JSON.stringify(metric);
    expect(metric.leftInset, context).toBeGreaterThanOrEqual(7.5);
    expect(metric.leftInset, context).toBeLessThanOrEqual(8.5);
    expect(metric.rightInset, context).toBeGreaterThanOrEqual(7.5);
    expect(metric.rightInset, context).toBeLessThanOrEqual(8.5);
    expect(metric.paddingInlineStart, context).toBe("8px");
    expect(metric.paddingInlineEnd, context).toBe("8px");
    expect(metric.labelScrollWidth, context).toBeLessThanOrEqual(metric.labelClientWidth + 1);
  }
  expect(new Set(footerChipMetrics.map((metric) => metric.width)).size).toBeGreaterThan(1);
  await expect(editorCommand).toHaveAttribute("aria-pressed", "true");
  const dragBox = await editorUnit.boundingBox();
  if (!dragBox) throw new Error("Selected Editor Unit is unavailable for group drag.");
  await page.mouse.move(dragBox.x + 72, dragBox.y + 64);
  await page.mouse.down();
  await page.mouse.move(dragBox.x + 120, dragBox.y + 112, { steps: 8 });
  await page.mouse.up();
  await expect(editorUnit).toHaveClass(/border-signal/u);
  await expect(platformUnit).toHaveClass(/border-signal/u);
  await editorCommand.click();
  await expect(editorUnit).toHaveClass(/border-signal/u);
  await expect(platformUnit).toHaveClass(/border-signal/u);

  await selectDialogRadio(page, "theme-toggle", "theme-dialog", "dark");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expectSidebarNavigation(page, 64);
  const darkTopBackground = await getBackgroundColor(topActions);
  expect(darkTopBackground).not.toBe("rgba(0, 0, 0, 0)");
  expect(await getBackgroundColor(viewportActions)).toBe(darkTopBackground);
  const darkUnitResting = await getBackgroundPresentation(editorUnit);
  await expectStableHoverGeometry(editorUnit);
  const darkUnitHover = await getBackgroundPresentation(editorUnit);
  expect(darkUnitHover).toEqual(darkUnitResting);
  expect(darkUnitHover.alpha).toBe(1);
  expect(darkUnitHover.opacity).toBe("1");
  await assertLocalRequests();
});

test("@regression @editor persists Editor distribution highlighting and selected placement connections", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await replaceStateFromFile(page, await createDistributionStateFile());
  await page.reload({ waitUntil: "domcontentloaded" });

  const productUnit = page.locator('fieldset[aria-label="Canvas Unit Product"]');
  const platformUnit = page.locator('fieldset[aria-label="Canvas Unit Platform"]');
  await productUnit.click({ button: "right", position: { x: 80, y: 40 } });
  let distributionAction = page.locator('[data-demo-id="org-editor-distribution-mode-action"]');
  await expect(distributionAction).toHaveAttribute("role", "menuitem");
  await expect(distributionAction).toHaveAttribute("aria-haspopup", "menu");
  await distributionAction.focus();
  await distributionAction.press("Enter");
  let distributionSelectedAction = page.locator(
    '[data-demo-id="org-editor-distribution-selected-action"]',
  );
  await expect(distributionSelectedAction).toHaveAttribute("aria-checked", "false");
  await distributionSelectedAction.press("Enter");
  await expect(distributionAction).toHaveCount(0);
  await productUnit.click({ button: "right", position: { x: 80, y: 40 } });
  await page.locator('[data-demo-id="org-editor-distribution-mode-action"]').click();
  const distributionBranchAction = page.locator(
    '[data-demo-id="org-editor-distribution-branch-action"]',
  );
  await expect(distributionBranchAction).toHaveAttribute("aria-checked", "mixed");
  await distributionBranchAction.click();
  await platformUnit.click({ button: "right", position: { x: 80, y: 40 } });
  await page.locator('[data-demo-id="org-editor-distribution-mode-action"]').click();
  await expect(
    page.locator('[data-demo-id="org-editor-distribution-selected-action"]'),
  ).toHaveAttribute("aria-checked", "true");
  await page.locator('[data-demo-id="org-editor-distribution-selected-action"]').click();

  const sharedRow = productUnit.locator(
    '[data-org-editor-employee-id="10000000-0000-4000-8000-000000000001"]',
  );
  const sourceOnlyRow = productUnit.locator(
    '[data-org-editor-employee-id="10000000-0000-4000-8000-000000000004"]',
  );
  await expect(sharedRow).toHaveAttribute("data-distribution-status", "assigned");
  await expect(sharedRow).toHaveAccessibleName(/Distributed to 1 other Units/u);
  await expect(sourceOnlyRow).toHaveAttribute("data-distribution-status", "sourceOnly");
  await expect(sourceOnlyRow).toHaveAccessibleName(/Only in this Unit/u);
  await expect
    .poll(async () => {
      const assigned = await getBackgroundColor(sharedRow);
      const sourceOnly = await getBackgroundColor(sourceOnlyRow);
      return assigned !== "oklab(0 0 0 / 0)" && assigned !== sourceOnly;
    })
    .toBe(true);

  await sharedRow.click();
  await expect(page.locator("[data-distribution-connection]")).toHaveCount(1);
  await expect(page.locator("[data-distribution-connection] circle")).toHaveCount(1);
  const editorCanvas = page.locator('[data-demo-id="org-editor-canvas"]');
  const editorCanvasBox = await editorCanvas.boundingBox();
  if (!editorCanvasBox) throw new Error("Editor canvas is unavailable.");
  const blankCanvasPoint = {
    x: editorCanvasBox.x + editorCanvasBox.width - 180,
    y: editorCanvasBox.y + editorCanvasBox.height - 90,
  };
  await page.mouse.move(blankCanvasPoint.x, blankCanvasPoint.y);
  await page.mouse.down();
  await page.mouse.move(blankCanvasPoint.x - 80, blankCanvasPoint.y - 40, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator("[data-distribution-connection]")).toHaveCount(1);
  await page.mouse.click(blankCanvasPoint.x - 80, blankCanvasPoint.y - 40);
  await expect(page.locator("[data-distribution-connection]")).toHaveCount(0);
  await sharedRow.click();
  await expect(page.locator("[data-distribution-connection]")).toHaveCount(1);
  await sourceOnlyRow.click({ modifiers: ["Control"] });
  await expect(page.locator("[data-distribution-connection]")).toHaveCount(0);
  await expect(sharedRow).toHaveAttribute("data-distribution-status", "assigned");

  const placementAction = sharedRow
    .locator("..")
    .locator('[data-demo-id="org-editor-employee-placements-action"]');
  await expect(placementAction).toBeVisible();
  await placementAction.click();
  const placementDialog = page.locator('[data-demo-id="employee-placement-dialog"]');
  const placementCanvas = placementDialog.locator('[data-demo-id="employee-placement-canvas"]');
  await expect(placementDialog).toBeVisible();
  await expect(placementDialog.locator('[data-placement-node="unit"]')).toHaveCount(2);
  await expect(placementDialog.locator("[data-placement-connection]")).toHaveCount(2);
  const initialPlacementScale = Number(await placementCanvas.getAttribute("data-placement-scale"));
  await placementDialog.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect
    .poll(async () => Number(await placementCanvas.getAttribute("data-placement-scale")))
    .toBeGreaterThan(initialPlacementScale);
  const initialPlacementX = Number(await placementCanvas.getAttribute("data-placement-x"));
  const placementBox = await placementCanvas.boundingBox();
  if (!placementBox) throw new Error("Employee placement canvas is unavailable.");
  await page.mouse.move(placementBox.x + 48, placementBox.y + 80);
  await page.mouse.down();
  await page.mouse.move(placementBox.x + 88, placementBox.y + 100, { steps: 4 });
  await page.mouse.up();
  await expect
    .poll(async () => Number(await placementCanvas.getAttribute("data-placement-x")))
    .toBeGreaterThan(initialPlacementX);
  await placementDialog.locator('[data-demo-id="employee-placement-fit"]').click();
  await placementDialog
    .getByRole("button", { name: /Locate Avery Stone in Unit Platform/u })
    .click();
  await expect(placementDialog).toHaveCount(0);
  const platformSharedRow = platformUnit.locator(
    '[data-org-editor-employee-id="10000000-0000-4000-8000-000000000001"]',
  );
  await expect(platformSharedRow).toBeVisible();
  await expect(platformSharedRow.locator("..")).toHaveAttribute("data-selected", "true");

  await productUnit.click({ position: { x: 80, y: 40 } });
  await platformUnit.click({ modifiers: ["Control"], position: { x: 80, y: 40 } });
  await productUnit.click({ button: "right", position: { x: 80, y: 40 } });
  distributionAction = page.locator('[data-demo-id="org-editor-distribution-mode-action"]');
  await distributionAction.press("Enter");
  distributionSelectedAction = page.locator(
    '[data-demo-id="org-editor-distribution-selected-action"]',
  );
  await expect(distributionSelectedAction).toHaveAttribute("aria-checked", "mixed");
  await distributionSelectedAction.press("Enter");
  await productUnit.click({ button: "right", position: { x: 80, y: 40 } });
  distributionAction = page.locator('[data-demo-id="org-editor-distribution-mode-action"]');
  await distributionAction.press("Enter");
  distributionSelectedAction = page.locator(
    '[data-demo-id="org-editor-distribution-selected-action"]',
  );
  await expect(distributionSelectedAction).toHaveAttribute("aria-checked", "true");
  await distributionSelectedAction.press("Space");
  await productUnit.click({ button: "right", position: { x: 80, y: 40 } });
  distributionAction = page.locator('[data-demo-id="org-editor-distribution-mode-action"]');
  await distributionAction.press("Enter");
  distributionSelectedAction = page.locator(
    '[data-demo-id="org-editor-distribution-selected-action"]',
  );
  await expect(distributionSelectedAction).toHaveAttribute("aria-checked", "false");
  await distributionSelectedAction.press("Enter");
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: "domcontentloaded" });

  const restoredProduct = page.locator('fieldset[aria-label="Canvas Unit Product"]');
  await restoredProduct.click({ button: "right", position: { x: 80, y: 40 } });
  await page.locator('[data-demo-id="org-editor-distribution-mode-action"]').click();
  await expect(
    page.locator('[data-demo-id="org-editor-distribution-selected-action"]'),
  ).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  const restoredPlatform = page.locator('fieldset[aria-label="Canvas Unit Platform"]');
  await restoredPlatform.click({ button: "right", position: { x: 80, y: 40 } });
  await page.locator('[data-demo-id="org-editor-distribution-mode-action"]').click();
  await expect(
    page.locator('[data-demo-id="org-editor-distribution-selected-action"]'),
  ).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");

  const downloadedState = await exportState(page);
  expect(downloadedState.ui.editor.views[0]?.distributionModeUnitIds).toEqual([
    "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  ]);

  await selectDialogRadio(page, "theme-toggle", "theme-dialog", "dark");
  const darkSharedRow = page
    .locator('[data-org-editor-unit-id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"]')
    .locator('[data-distribution-status="assigned"]');
  await expect(darkSharedRow).toBeVisible();
  expect(await getBackgroundColor(darkSharedRow)).not.toBe("rgba(0, 0, 0, 0)");

  await selectDialogRadio(page, "language-toggle", "language-dialog", "ru");
  await page
    .locator('[data-org-editor-unit-id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"]')
    .click({ button: "right", position: { x: 80, y: 40 } });
  await expect(page.locator('[data-demo-id="org-editor-distribution-mode-action"]')).toContainText(
    ruMessages.Ui["Distribution mode"],
  );
  await page.keyboard.press("Escape");
  await selectDialogRadio(page, "language-toggle", "language-dialog", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page
    .locator('[data-org-editor-unit-id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"]')
    .click({ button: "right", position: { x: 80, y: 40 } });
  await expect(page.locator('[data-demo-id="org-editor-distribution-mode-action"]')).toContainText(
    arMessages.Ui["Distribution mode"],
  );
  await page.locator('[data-demo-id="org-editor-distribution-mode-action"]').focus();
  await page.locator('[data-demo-id="org-editor-distribution-mode-action"]').press("ArrowLeft");
  await expect(
    page.locator('[data-demo-id="org-editor-distribution-branch-action"]'),
  ).toContainText(arMessages.Ui["Selected Units and descendants"]);
  await assertLocalRequests();
});

test("@core @regression @editor creates, isolates, renames, restores, and deletes Editor Views", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Editor", exact: true }).click();

  const viewSelect = page.locator('[data-demo-id="org-editor-view-select"]');
  await expect(viewSelect).toContainText("Units");
  const viewToolbar = page.locator('[data-demo-id="org-editor-view-toolbar"]');
  const createViewButton = page.locator('[data-demo-id="org-editor-create-view"]');
  await createViewButton.hover();
  await expect(viewToolbar.getByRole("tooltip")).toHaveCount(0);
  await expect(createViewButton).not.toHaveAttribute("title");
  await createViewButton.focus();
  await expect(viewToolbar.getByRole("tooltip")).toHaveCount(0);
  await page.locator('[data-demo-id="org-editor-create-view"]').click();
  let dialog = page.getByRole("dialog", { name: "Create View", exact: true });
  await dialog.getByLabel("View name", { exact: true }).fill("Scenario A");
  await dialog.getByLabel("View source", { exact: true }).click();
  await page.getByRole("option", { name: "Copy a View", exact: true }).click();
  await dialog.getByRole("button", { name: "Create", exact: true }).click();

  await expect(viewSelect).toContainText("Scenario A");
  const copiedProduct = page.locator('fieldset[aria-label="Canvas Unit Product"]');
  await copiedProduct.click({ button: "right", position: { x: 20, y: 20 } });
  await page.locator('[data-demo-id="org-editor-edit-unit-action"]').click();
  dialog = page.getByRole("dialog", { name: "Edit Unit", exact: true });
  await dialog.getByLabel("Name", { exact: true }).fill("Future Product");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toBeVisible();
  await page
    .locator('fieldset[aria-label="Canvas Unit Future Product"]')
    .click({ position: { x: 80, y: 54 } });
  await page.keyboard.press("Control+c");

  await viewSelect.click();
  await page.getByRole("option", { name: "Units", exact: true }).click();
  await expect(page.locator('fieldset[aria-label="Canvas Unit Product"]')).toBeVisible();
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(0);
  const canvasImages = page.locator('[data-canvas-element-type="image"]');
  const initialCanvasImageCount = await canvasImages.count();
  await page.keyboard.press("Control+v");
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(1);
  await expect(canvasImages).toHaveCount(initialCanvasImageCount);
  await page.keyboard.press("Control+z");
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(0);

  await viewSelect.click();
  await page.getByRole("option", { name: "Scenario A", exact: true }).click();
  await page
    .locator('fieldset[aria-label="Canvas Unit Future Product"]')
    .click({ position: { x: 80, y: 54 } });
  const internalMarker = await page.evaluate(() => {
    const transfer = new DataTransfer();
    window.dispatchEvent(new ClipboardEvent("copy", { bubbles: true, clipboardData: transfer }));
    return transfer.getData("text/plain");
  });
  expect(internalMarker).toMatch(/^org-tools-editor-clipboard:/u);
  await viewSelect.click();
  await page.getByRole("option", { name: "Units", exact: true }).click();
  await page.evaluate(
    ({ marker, pngBase64 }) => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, ctrlKey: true, key: "v" }),
      );
      const bytes = Uint8Array.from(atob(pngBase64), (character) => character.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], "canvas.png", { type: "image/png" }));
      transfer.setData("text/plain", marker);
      window.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, clipboardData: transfer }));
    },
    {
      marker: internalMarker,
      pngBase64:
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2R2sAAAAASUVORK5CYII=",
    },
  );
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(1);
  await expect(canvasImages).toHaveCount(initialCanvasImageCount);
  await page.keyboard.press("Control+z");
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(0);

  await page.evaluate((pngBase64) => {
    window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, ctrlKey: true, key: "v" }));
    const bytes = Uint8Array.from(atob(pngBase64), (character) => character.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], "canvas.png", { type: "image/png" }));
    window.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, clipboardData: transfer }));
  }, "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2R2sAAAAASUVORK5CYII=");
  await expect(canvasImages).toHaveCount(initialCanvasImageCount + 1);
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(canvasImages).toHaveCount(initialCanvasImageCount);
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, ctrlKey: true, key: "v" }));
    const transfer = new DataTransfer();
    transfer.setData("text/plain", "external text");
    window.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, clipboardData: transfer }));
  });
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(0);

  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, ctrlKey: true, key: "v" }));
  });
  await page.waitForTimeout(150);
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(1);
  await page.evaluate(() => {
    window.dispatchEvent(new ClipboardEvent("paste", { bubbles: true }));
  });
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(1);
  await page.keyboard.press("Control+z");
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(0);

  await viewSelect.click();
  await page.getByRole("option", { name: "Scenario A", exact: true }).click();
  await page
    .locator('fieldset[aria-label="Canvas Unit Future Product"]')
    .click({ position: { x: 80, y: 54 } });
  await page.keyboard.press("Control+c");
  await viewSelect.click();
  await page.getByRole("option", { name: "Units", exact: true }).click();
  await page.keyboard.press("Control+v");
  await page.keyboard.press("Control+v");
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(2);
  await page.keyboard.press("Control+z");
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(1);
  await page.keyboard.press("Control+z");
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toHaveCount(0);
  await viewSelect.click();
  await page.getByRole("option", { name: "Scenario A", exact: true }).click();

  await page.locator('[data-demo-id="org-editor-rename-view"]').click();
  dialog = page.getByRole("dialog", { name: "Rename View", exact: true });
  await dialog.getByLabel("View name", { exact: true }).fill("Scenario B");
  await dialog.getByRole("button", { name: "Rename", exact: true }).click();
  await expect(viewSelect).toContainText("Scenario B");
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(viewSelect).toContainText("Scenario B");
  await expect(page.locator('fieldset[aria-label="Canvas Unit Future Product"]')).toBeVisible();

  await page.locator('[data-demo-id="org-editor-delete-view"]').click();
  dialog = page.getByRole("dialog", { name: "Delete View", exact: true });
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(viewSelect).toContainText("Units");
  await viewSelect.click();
  await expect(page.getByRole("option", { name: "Scenario B", exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await assertLocalRequests();
});

test("@regression @editor @units edits, safely previews, persists, and discards Unit Markdown notes", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Editor", exact: true }).click();

  const productUnit = page.locator('fieldset[aria-label="Canvas Unit Product"]');
  const noteAction = productUnit.locator('[data-demo-id="unit-note-action"]');
  await expect(noteAction).toHaveAttribute("data-note-active", "false");
  await expect(noteAction).toHaveCSS("opacity", "0");
  await productUnit.hover();
  await expect(noteAction).toHaveCSS("opacity", "1");
  await noteAction.click();

  let dialog = page.getByRole("dialog", { name: "Note for Product", exact: true });
  await expect(dialog.locator('[data-demo-id="unit-note-preview-tab"]')).toHaveAttribute(
    "data-state",
    "active",
  );
  await expect(dialog.locator('[data-demo-id="unit-note-empty"]')).toBeVisible();
  await dialog.locator('[data-demo-id="unit-note-editor-tab"]').click();
  const noteSource = [
    "# Platform scope",
    "",
    "**Owns delivery.**",
    "",
    "| Area | Owner |",
    "| --- | --- |",
    "| API | Platform |",
    "",
    "![Remote diagram](https://external.example.test/diagram.png)",
    "",
    "<script>window.noteExecuted = true</script>",
    "",
    "[Reference](https://external.example.test/reference)",
  ].join("\n");
  await dialog.locator('[data-demo-id="unit-note-editor"]').fill(noteSource);
  await dialog.locator('[data-demo-id="unit-note-preview-tab"]').click();
  const preview = dialog.locator('[data-demo-id="unit-note-preview"]');
  await expect(preview.getByRole("heading", { name: "Platform scope", exact: true })).toBeVisible();
  await expect(preview.getByRole("table")).toBeVisible();
  await expect(
    preview.getByText("Image not displayed: Remote diagram", { exact: true }),
  ).toBeVisible();
  await expect(preview.locator("img,script")).toHaveCount(0);
  await expect(preview.getByRole("link", { name: "Reference", exact: true })).toHaveAttribute(
    "rel",
    "noopener noreferrer",
  );
  await expect(preview.getByRole("link", { name: "Reference", exact: true })).toHaveAttribute(
    "referrerpolicy",
    "no-referrer",
  );
  expect(await page.evaluate(() => "noteExecuted" in window)).toBe(false);
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(noteAction).toHaveAttribute("data-note-active", "true");
  await expect(noteAction).toHaveCSS("opacity", "1");

  await page.waitForTimeout(400);
  await page.reload({ waitUntil: "domcontentloaded" });
  const restoredUnit = page.locator('fieldset[aria-label="Canvas Unit Product"]');
  const restoredAction = restoredUnit.locator('[data-demo-id="unit-note-action"]');
  await expect(restoredAction).toHaveAttribute("data-note-active", "true");
  await restoredAction.click();
  dialog = page.getByRole("dialog", { name: "Note for Product", exact: true });
  await expect(dialog.locator('[data-demo-id="unit-note-preview-tab"]')).toHaveAttribute(
    "data-state",
    "active",
  );
  await dialog.locator('[data-demo-id="unit-note-editor-tab"]').click();
  await dialog.locator('[data-demo-id="unit-note-editor"]').fill("Unsaved replacement");
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  const discard = page.getByRole("alertdialog", { name: "Discard note changes?", exact: true });
  await expect(discard).toBeVisible();
  await discard.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await discard.getByRole("button", { name: "Discard changes", exact: true }).click();
  await expect(dialog).toBeHidden();

  await restoredAction.click();
  dialog = page.getByRole("dialog", { name: "Note for Product", exact: true });
  await expect(dialog.getByText("Owns delivery.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await assertLocalRequests();
});

test("@regression @editor @units deletes nested Units and detaches surviving annotations as one valid state", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Editor", exact: true }).click();
  const product = page.locator('fieldset[aria-label="Canvas Unit Product"]');
  const platform = page.locator('fieldset[aria-label="Canvas Unit Platform"]');
  await product.click({ position: { x: 72, y: 56 } });
  await platform.click({ modifiers: ["Control"], position: { x: 72, y: 56 } });
  await page.keyboard.press("Delete");
  await expect(product).toHaveCount(0);
  await expect(platform).toHaveCount(0);
  await expect(page.locator('[data-canvas-element-type="sticker"]')).toBeVisible();
  await expect(page.locator('[data-canvas-element-type="text"]')).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-demo-id="org-editor-empty-canvas-add"]')).toHaveCount(0);
  await expect(page.locator('[data-demo-id="org-editor-canvas-tools"]')).toBeVisible();
  await expect(page.locator('[data-canvas-element-type="sticker"]')).toBeVisible();
  await assertLocalRequests();
});

test("@regression @editor @output exports an aligned long-roster hierarchy as a decoded local PNG", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  const state = await createLongRosterState();
  await replaceStateFromFile(page, {
    buffer: Buffer.from(JSON.stringify(state)),
    mimeType: "application/json",
    name: "synthetic-long-roster.json",
  });
  await page.reload({ waitUntil: "domcontentloaded" });

  const product = page.locator('fieldset[aria-label="Canvas Unit Product"]');
  const firstRow = product.locator("[data-org-editor-employee-row]").first();
  const longTagFooter = product.locator("[data-org-editor-unit-tag-footer]");
  await expect(longTagFooter).not.toContainText("…");
  const longTagChips = longTagFooter.locator(
    `:scope > span[data-tag-label=${JSON.stringify(LONG_EXPORT_TAG)}]`,
  );
  await expect(longTagChips.first()).toBeVisible();
  expect(await longTagChips.count()).toBeGreaterThan(1);
  const longTagOverflow = await longTagChips.evaluateAll((elements) =>
    elements.map((element) => ({
      horizontal: element.scrollWidth - element.clientWidth,
      vertical: element.scrollHeight - element.clientHeight,
    })),
  );
  expect(longTagOverflow.every(({ horizontal }) => horizontal <= 1)).toBe(true);
  expect(longTagOverflow.every(({ vertical }) => vertical <= 1)).toBe(true);
  for (const label of MULTILINGUAL_LONG_TAGS) {
    const fragments = longTagFooter.locator(
      `:scope > span[data-tag-label=${JSON.stringify(label)}]`,
    );
    expect(await fragments.count()).toBeGreaterThan(0);
    await expect(fragments.first()).toBeVisible();
    const overflow = await fragments.evaluateAll((elements) =>
      elements.map((element) => element.scrollWidth - element.clientWidth),
    );
    expect(overflow.every((value) => value <= 1)).toBe(true);
  }
  const geometry = await product.evaluate((unitElement) => {
    const unit = unitElement.getBoundingClientRect();
    const header = unitElement.querySelector("[data-org-editor-unit-header]");
    const row = unitElement.querySelector("[data-org-editor-employee-row]");
    const avatar = row?.querySelector("[data-org-editor-employee-avatar]");
    const content = row?.querySelector("[data-org-editor-employee-content]");
    if (!(header instanceof HTMLElement) || !(row instanceof HTMLElement)) {
      throw new Error("Editor card geometry is unavailable.");
    }
    if (!(avatar instanceof HTMLElement) || !(content instanceof HTMLElement)) {
      throw new Error("Employee geometry is unavailable.");
    }
    const headerBox = header.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    const avatarBox = avatar.getBoundingClientRect();
    const contentBox = content.getBoundingClientRect();
    return {
      avatarCenterX: avatarBox.left + avatarBox.width / 2 - unit.left,
      avatarCenterY: avatarBox.top + avatarBox.height / 2 - rowBox.top,
      borderRadius: Number.parseFloat(window.getComputedStyle(unitElement).borderRadius),
      contentX: contentBox.left - unit.left,
      headerHeight: headerBox.height,
      rowHeight: rowBox.height,
      rowX: rowBox.left - unit.left,
    };
  });
  expect(geometry).toMatchObject({
    avatarCenterX: 27,
    borderRadius: 8,
    contentX: 45,
    headerHeight: 88,
    rowX: 9,
  });
  expect(geometry.avatarCenterY).toBe(geometry.rowHeight / 2);
  await expect(firstRow).toBeVisible();
  const badge = firstRow.locator("[data-org-editor-employee-avatar] > span:last-child");
  const badgeColor = await badge.evaluate((element) => {
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Missing canvas color support");
    context.fillStyle = getComputedStyle(element).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    return Array.from(context.getImageData(0, 0, 1, 1).data);
  });
  expect(badgeColor[3]).toBe(255);

  await page.evaluate(() => {
    const paintedText: string[] = [];
    const originalFillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, maxWidth) {
      paintedText.push(String(text));
      if (maxWidth === undefined) return originalFillText.call(this, text, x, y);
      return originalFillText.call(this, text, x, y, maxWidth);
    };
    (
      window as typeof window & { __orgToolsExportPaintedText?: string[] }
    ).__orgToolsExportPaintedText = paintedText;
  });

  await product.click({ button: "right", position: { x: 20, y: 20 } });
  await page.locator('[data-demo-id="org-editor-export-action"]').click();
  const exportDialog = page.getByRole("dialog", { name: "Export" });
  const preview = exportDialog.locator('[data-demo-id="org-editor-export-image"]');
  await expect(preview).toBeVisible();
  await expect(exportDialog.getByRole("button", { name: "Open", exact: true })).toHaveCount(0);
  await expect(exportDialog.getByText("Preview", { exact: true })).toHaveCount(0);
  await expect(
    exportDialog.getByRole("tab", { name: "Entire subtree", exact: true }).locator("svg"),
  ).toHaveCount(1);
  await expect(
    exportDialog.getByRole("tab", { name: "Unit only", exact: true }).locator("svg"),
  ).toHaveCount(1);
  await expect
    .poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalHeight))
    .toBeGreaterThan(1_000);
  const paintedText = await page.evaluate(
    () =>
      (window as typeof window & { __orgToolsExportPaintedText?: string[] })
        .__orgToolsExportPaintedText ?? [],
  );
  expect(paintedText).toEqual(expect.arrayContaining(["Remote", "Engineering", "Accessibility"]));
  expect(paintedText.some((text) => text.includes("Sep 1, 2026"))).toBe(true);
  expect(paintedText).not.toContain("Live");
  expect(paintedText).not.toContain("Static");
  expect(paintedText).not.toContain("Dynamic");

  await exportDialog.locator('[data-slot="dialog-body"]').evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(exportDialog.locator("#org-editor-export-image-boss-label")).toHaveCount(0);
  await expect(
    exportDialog.getByRole("button", { name: "avatarBase64Url", exact: true }),
  ).toHaveCount(0);
  await expect(exportDialog.getByLabel("Density", { exact: true })).toHaveCount(0);
  await expect(exportDialog.getByLabel("Font", { exact: true })).toHaveCount(0);
  await expect(exportDialog.getByLabel("Title", { exact: true })).toHaveCount(0);
  await expect(exportDialog.getByRole("button", { name: "Background color" })).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await exportDialog.getByRole("button", { name: "Save", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("Product.png");
  const path = await download.path();
  const image = sharp(await readFile(path ?? ""));
  const metadata = await image.metadata();
  const pixels = await image.ensureAlpha().raw().toBuffer();
  expect(pixels.includes(Buffer.from(badgeColor))).toBe(true);
  expect(metadata).toMatchObject({ format: "png", hasAlpha: true });
  expect(metadata.width ?? 0).toBeGreaterThanOrEqual(300);
  expect(metadata.height ?? 0).toBeGreaterThan(1_000);

  await exportDialog.getByRole("tab", { name: "JSON", exact: true }).click();
  await expect(exportDialog.locator('[data-demo-id="json-top-level-field-units"]')).toBeVisible();
  await expect(exportDialog.locator('[data-demo-id="json-top-level-field-tags"]')).toBeVisible();
  await expect(exportDialog.getByText("Preview", { exact: true })).toHaveCount(0);
  const jsonPromise = page.waitForEvent("download");
  await exportDialog.getByRole("button", { name: "Save", exact: true }).click();
  const jsonDownload = await jsonPromise;
  expect(jsonDownload.suggestedFilename()).toBe("Product.json");
  const jsonPath = await jsonDownload.path();
  const records = JSON.parse(await readFile(jsonPath ?? "", "utf8")) as Array<
    Record<string, unknown>
  >;
  expect(records.length).toBeGreaterThan(0);

  await exportDialog.getByRole("tab", { name: "Template", exact: true }).click();
  await expect(exportDialog.locator('[data-demo-id="export-row-mode"]')).toHaveCount(0);
  await expect(exportDialog.getByText("Preview", { exact: true })).toHaveCount(0);
  const editorFormatInput = exportDialog.getByLabel("Format", { exact: true });
  await expect(editorFormatInput).toHaveAttribute("placeholder", "Type @ to add tokens");
  await exportDialog.getByRole("button", { name: "Token suggestions help", exact: true }).focus();
  await expect(exportDialog.getByRole("tooltip")).toBeVisible();
  await expect(exportDialog.getByRole("tooltip")).toContainText(
    "Type @ to open token suggestions.",
  );
  await editorFormatInput.fill("@unitn");
  await expect(exportDialog.locator('[data-demo-id="template-token-suggestions"]')).toContainText(
    "{unitName}",
  );
  await editorFormatInput.press("Enter");
  await expect(editorFormatInput).toHaveValue("{unitName}");
  await editorFormatInput.fill("{unitName}\n{unitName}\n");
  await exportDialog
    .getByRole("checkbox", { name: "Keep only unique values", exact: true })
    .click();
  const templatePromise = page.waitForEvent("download");
  await exportDialog.getByRole("button", { name: "Save", exact: true }).click();
  const templateDownload = await templatePromise;
  expect(templateDownload.suggestedFilename()).toBe("Product.txt");
  const templatePath = await templateDownload.path();
  const templateLines = (await readFile(templatePath ?? "", "utf8")).split("\n");
  expect(new Set(templateLines).size).toBe(templateLines.length);
  await assertLocalRequests();
});

test("@regression @editor edge-pans Unit, Employee, connection, and marquee drags", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Editor", exact: true }).click();
  const canvas = page.locator('[data-demo-id="org-editor-canvas"]');
  const canvasBox = await canvas.boundingBox();
  if (!canvasBox) throw new Error("Editor canvas is unavailable.");
  const rightEdgeX = canvasBox.x + canvasBox.width - 2;
  const viewportX = async () => Number(await canvas.getAttribute("data-viewport-x"));
  const waitForEdgePanFrame = () =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
  const expectEdgePan = async (before: number, pointerY: number) => {
    let inset = 0;
    await expect
      .poll(async () => {
        inset = inset === 0 ? 1 : 0;
        await page.mouse.move(rightEdgeX - inset, pointerY);
        await waitForEdgePanFrame();
        return viewportX();
      })
      .toBeLessThan(before - 1);
  };
  const panDragToRightEdge = async (start: { x: number; y: number }) => {
    const before = await viewportX();
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await expect(canvas).not.toHaveAttribute("data-active-drag-type", "none");
    await page.mouse.move(rightEdgeX, start.y, { steps: 6 });
    await expectEdgePan(before, start.y);
    await page.mouse.up();
  };
  const focusPrimary = async () => {
    await page.locator('[data-demo-id="org-editor-focus-primary-unit-button"]').click();
  };

  const product = page.locator('fieldset[aria-label="Canvas Unit Product"]');
  let bounds = await product.boundingBox();
  if (!bounds) throw new Error("Product Unit is unavailable.");
  await panDragToRightEdge({ x: bounds.x + 80, y: bounds.y + 56 });

  await focusPrimary();
  const employeeRow = product.locator("[data-org-editor-employee-row]").first();
  bounds = await employeeRow.boundingBox();
  if (!bounds) throw new Error("Editor Employee row is unavailable.");
  await panDragToRightEdge({ x: bounds.x + 40, y: bounds.y + bounds.height / 2 });

  await focusPrimary();
  const connectionHandle = product.getByRole("button", { name: "Drag Unit connection" });
  bounds = await connectionHandle.boundingBox();
  if (!bounds) throw new Error("Editor connection handle is unavailable.");
  await panDragToRightEdge({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 });

  await focusPrimary();
  const beforeMarquee = await viewportX();
  const marqueeStart = {
    x: canvasBox.x + canvasBox.width / 2,
    y: canvasBox.y + canvasBox.height - 96,
  };
  await page.keyboard.down("Control");
  await page.mouse.move(marqueeStart.x, marqueeStart.y);
  await page.mouse.down();
  await page.mouse.move(rightEdgeX, marqueeStart.y, { steps: 6 });
  await expectEdgePan(beforeMarquee, marqueeStart.y);
  await expect(page.locator("[data-org-editor-selection-rect]")).toBeVisible();
  await page.mouse.up();
  await page.keyboard.up("Control");
  await assertLocalRequests();
});

test("@regression @employees renders safe profile links, birthdays, and dated tag events", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  const state = JSON.parse(await readFile(syntheticStatePath, "utf8")) as OrgToolsState;
  const datedEmployee = state.organization.employees.find(
    (employee) => employee.firstName === "Morgan" && employee.lastName === "Park",
  );
  if (!datedEmployee) throw new Error("Synthetic dated-tag Employee is unavailable.");
  const planningTag = state.organization.tags.find((tag) => tag.label === "Planning");
  if (!planningTag) throw new Error("Synthetic Planning Tag is unavailable.");
  datedEmployee.tags.push({ date: "2026-07-10", tagId: planningTag.id });
  state.organization.employeeDisplayFormats.employees =
    "[{fullName}]({profileUrl})\n{username}\n{email}\n{positions}\n{tags}";
  await replaceStateFromFile(page, {
    buffer: Buffer.from(JSON.stringify(state)),
    mimeType: "application/json",
    name: "calendar-events-state.json",
  });
  await page.reload({ waitUntil: "domcontentloaded" });

  await page.getByRole("tab", { name: "Employees", exact: true }).click();
  const profileLink = page.getByRole("link", { name: "Avery Stone", exact: true }).first();
  await expect(profileLink).toHaveAttribute("href", "https://example.test/profiles/avery-stone");
  await expect(profileLink).toHaveAttribute("target", "_blank");
  await expect(profileLink).toHaveAttribute("rel", "noopener noreferrer");
  await expect(profileLink).toHaveAttribute("referrerpolicy", "no-referrer");

  await page.getByRole("tab", { name: "Calendar", exact: true }).click();
  await expect(page.locator('[data-demo-id="calendar-weekdays"]')).toBeVisible();
  const julyBirthday = page.locator('[data-calendar-date="2026-07-22"]');
  await expect(julyBirthday).toHaveRole("button");
  await julyBirthday.click();
  const birthdayDialog = page.getByRole("dialog", { name: /July 22, 2026/ });
  await expect(birthdayDialog).toContainText("Jordan Reed");
  await expect(
    birthdayDialog.getByText("Birthdays and dated tags for this day", { exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('[data-demo-id="calendar-day-event-list"]')).toHaveCSS(
    "padding-left",
    "0px",
  );
  await expect(page.locator('[data-demo-id="calendar-day-event-list"]')).toHaveCSS(
    "padding-right",
    "0px",
  );
  await expect(
    birthdayDialog.getByRole("button", { name: "Edit Employee tags", exact: true }),
  ).toBeVisible();
  await birthdayDialog.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Edit Employee" })).toBeVisible();
  await page
    .getByRole("dialog", { name: "Edit Employee" })
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await birthdayDialog.getByRole("button", { name: "Delete", exact: true }).click();
  await page.locator('[data-demo-id="calendar-confirm-delete-employee"]').click();
  await expect(birthdayDialog.locator('[data-demo-id="calendar-birthdays-section"]')).toHaveCount(
    0,
  );
  await expect(birthdayDialog.getByText("Birthdays", { exact: true })).toHaveCount(0);
  await expect(birthdayDialog.getByText("Dated tags", { exact: true })).toHaveCount(0);
  await birthdayDialog.getByRole("button", { name: "Close" }).click();
  await page.locator('[data-calendar-date="2026-07-10"]').click();
  const datedTagDayDialog = page.getByRole("dialog", { name: /July 10, 2026/ });
  await expect(datedTagDayDialog.getByText("Dated tags", { exact: true })).toHaveCount(0);
  await expect(datedTagDayDialog).toContainText("Morgan Park");
  const datedEmployeeCards = datedTagDayDialog.locator(
    '[data-demo-id="calendar-day-employee-card"]',
  );
  await expect(datedEmployeeCards).toHaveCount(2);
  const datedEmployeeCard = datedEmployeeCards.first();
  await expect(datedEmployeeCard.locator("[data-employee-card-actions] button")).toHaveCount(3);
  await expect(datedEmployeeCard.getByRole("button", { name: "Edit", exact: true })).toBeVisible();
  await expect(
    datedEmployeeCard.getByRole("button", { name: "Delete", exact: true }),
  ).toBeVisible();
  await expect(datedTagDayDialog.locator('[data-demo-id="calendar-day-tag-heading"]')).toHaveText([
    "Operations",
    "Planning",
  ]);
  await expect(
    datedTagDayDialog.locator('[data-demo-id="calendar-birthdays-section"]'),
  ).toHaveCount(0);
  await expect(datedTagDayDialog.getByText("Birthdays", { exact: true })).toHaveCount(0);
  await datedTagDayDialog
    .locator('[data-demo-id="calendar-day-tag-heading"]')
    .filter({ hasText: "Planning" })
    .click();
  const planningTagDialog = page.getByRole("dialog", { name: "Planning" });
  await expect(planningTagDialog).toContainText("Morgan Park");
  await expect(planningTagDialog.getByText("Current and upcoming", { exact: true })).toHaveCount(0);
  await planningTagDialog.getByRole("button", { name: "Close" }).click();
  await datedTagDayDialog.getByRole("button", { name: "Close" }).click();
  await page
    .locator('[data-demo-id="dated-tag-rail"]')
    .getByRole("button", { name: /Remote/ })
    .click();
  const futureTagDialog = page.getByRole("dialog", { name: "Remote" });
  await expect(futureTagDialog).toContainText("Avery Stone");
  await expect(futureTagDialog.getByText("Current and upcoming", { exact: true })).toHaveCount(0);
  await expect(futureTagDialog.locator('[data-slot="dialog-description"]')).toHaveCount(0);
  const futureEmployeeCard = futureTagDialog
    .locator('[data-demo-id="calendar-tag-event-employee-card"]')
    .first();
  await expect(futureEmployeeCard).toBeVisible();
  await expect(futureEmployeeCard.locator("[data-employee-card-actions] button")).toHaveCount(3);
  await expect(futureEmployeeCard.getByRole("button", { name: "Edit", exact: true })).toBeVisible();
  await expect(
    futureEmployeeCard.getByRole("button", { name: "Delete", exact: true }),
  ).toBeVisible();
  await expect(
    futureTagDialog.locator('[data-demo-id="calendar-past-events-section"]'),
  ).toHaveCount(0);
  await expect(futureTagDialog.getByText("Past", { exact: true })).toHaveCount(0);
  await expect(futureTagDialog.getByText("No past events", { exact: true })).toHaveCount(0);
  await futureTagDialog.getByRole("button", { name: "Close" }).click();
  await page
    .locator('[data-demo-id="dated-tag-rail"]')
    .getByRole("button", { name: /Operations/ })
    .click();
  const tagDialog = page.getByRole("dialog", { name: "Operations" });
  await expect(tagDialog).toContainText("Morgan Park");
  await expect(tagDialog.getByText("Current and upcoming", { exact: true })).toHaveCount(0);
  await expect(tagDialog).toContainText("Past");
  const pastSection = tagDialog.locator('[data-demo-id="calendar-past-events-section"]');
  await expect(pastSection).toBeVisible();
  await expect(tagDialog.locator('[data-demo-id="calendar-upcoming-events-section"]')).toHaveCount(
    0,
  );
  await expect(tagDialog.locator('[data-slot="dialog-description"]')).toHaveCount(0);
  const tagEmployeeCard = tagDialog
    .locator('[data-demo-id="calendar-tag-event-employee-card"]')
    .first();
  await expect(tagEmployeeCard.locator("[data-employee-card-actions] button")).toHaveCount(3);
  await tagEmployeeCard.getByRole("button", { name: "Edit", exact: true }).click();
  const tagEmployeeDialog = page.getByRole("dialog", { name: "Edit Employee" });
  await tagEmployeeDialog.getByLabel("First name", { exact: true }).fill("Morgan Updated");
  await tagEmployeeDialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(tagDialog).toContainText("Morgan Updated Park");

  await assertLocalRequests();
});

test("@regression @employees keeps Calendar navigation in the header and fits July at 1280 by 720", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Calendar", exact: true }).click();

  const navigation = page.locator('[data-demo-id="calendar-header-navigation"]');
  await expect(page.locator('[data-demo-id="calendar-header"]')).toHaveCSS(
    "border-bottom-width",
    "1px",
  );
  await expectNoHorizontalRule(page.locator('[data-demo-id="dated-tag-rail"]'));
  const emptyDate = page.locator('[data-calendar-date="2026-07-01"]');
  const eventDate = page.locator('[data-calendar-date="2026-07-10"]');
  const weekendDate = page.locator('[data-calendar-date="2026-07-04"]');
  await expect(emptyDate).not.toHaveRole("button");
  await expect(eventDate).toHaveRole("button");
  await expect(emptyDate).toHaveCSS("border-top-width", "1px");
  await expect(emptyDate).not.toHaveCSS("cursor", "pointer");
  await expect(eventDate).toHaveCSS("cursor", "pointer");
  expect(await getBackgroundColor(weekendDate)).not.toBe(await getBackgroundColor(emptyDate));
  const weekendHeadings = page.locator('[data-demo-id="calendar-weekdays"] > .bg-calendar-weekend');
  await expect(weekendHeadings).toHaveCount(2);
  const emptyRestingBackground = await getBackgroundColor(emptyDate);
  await expectStableHoverGeometry(emptyDate);
  expect(await getBackgroundColor(emptyDate)).toBe(emptyRestingBackground);
  await emptyDate.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const eventRestingBackground = await getBackgroundColor(eventDate);
  await expectStableHoverGeometry(eventDate);
  await expect.poll(() => getBackgroundColor(eventDate)).not.toBe(eventRestingBackground);
  const dateNumberOffsets = await Promise.all(
    [emptyDate, eventDate].map((date) =>
      date.evaluate((element) => {
        const number = element.querySelector("span");
        if (!(number instanceof HTMLElement)) throw new Error("Calendar date number is missing.");
        return number.getBoundingClientRect().top - element.getBoundingClientRect().top;
      }),
    ),
  );
  expect(dateNumberOffsets[0]).toBeCloseTo(dateNumberOffsets[1] ?? 0, 1);
  const todayDate = page.locator('[data-today="true"]');
  await expect(todayDate).toHaveCount(1);
  expect(await getBackgroundColor(todayDate)).not.toBe(await getBackgroundColor(emptyDate));
  expect(
    await todayDate
      .locator("span")
      .first()
      .evaluate((element) => window.getComputedStyle(element).backgroundColor),
  ).not.toBe("rgba(0, 0, 0, 0)");
  await expect(navigation).toContainText("July 2026");
  await expect(navigation.getByRole("button", { name: "Previous", exact: true })).toBeVisible();
  await expect(navigation.getByRole("button", { name: "Next", exact: true })).toBeVisible();
  await expect(navigation.getByRole("button", { name: "Today", exact: true })).toHaveCount(0);
  await navigation.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(navigation.getByRole("button", { name: "Today", exact: true })).toBeVisible();
  await navigation.getByRole("button", { name: "Today", exact: true }).click();
  await expect(navigation).toContainText("July 2026");
  const datedTagSpacing = await page
    .locator('[data-demo-id="calendar-dated-tag-group"]')
    .evaluateAll((groups) =>
      groups.map((group) => {
        const surface = group.querySelector("[data-tag-color-surface]");
        const [label, dot, count] = [...(surface?.children ?? [])].slice(-3);
        if (
          !(label instanceof HTMLElement) ||
          !(dot instanceof HTMLElement) ||
          !(count instanceof HTMLElement)
        ) {
          throw new Error("Calendar dated-tag content is incomplete.");
        }
        return {
          afterDot: count.getBoundingClientRect().left - dot.getBoundingClientRect().right,
          beforeDot: dot.getBoundingClientRect().left - label.getBoundingClientRect().right,
        };
      }),
    );
  expect(datedTagSpacing.length).toBeGreaterThan(1);
  for (const spacing of datedTagSpacing) {
    expect(spacing.beforeDot).toBeCloseTo(spacing.afterDot, 1);
    expect(spacing.beforeDot).toBeCloseTo(4, 1);
  }
  const layout = await page.locator('[data-demo-id="calendar-scroll-area"]').evaluate((element) => {
    const grid = element.querySelector('[data-demo-id="calendar-month-grid"]');
    if (!(grid instanceof HTMLElement)) throw new Error("Calendar grid is unavailable.");
    const area = element as HTMLElement;
    return {
      gridBottom: grid.getBoundingClientRect().bottom,
      gridRight: grid.getBoundingClientRect().right,
      scrollBottom: area.getBoundingClientRect().bottom,
      scrollHeight: area.scrollHeight,
      scrollRight: area.getBoundingClientRect().right,
      scrollWidth: area.scrollWidth,
      visibleHeight: area.clientHeight,
      visibleWidth: area.clientWidth,
    };
  });
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.visibleWidth);
  expect(layout.scrollHeight).toBeLessThanOrEqual(layout.visibleHeight);
  expect(layout.gridRight).toBeLessThanOrEqual(layout.scrollRight);
  expect(layout.gridBottom).toBeLessThanOrEqual(layout.scrollBottom);

  await selectDialogRadio(page, "language-toggle", "language-dialog", "ru");
  await expect(
    navigation.getByRole("button", { name: ruMessages.Ui.Previous, exact: true }),
  ).toBeVisible();
  await expect(
    navigation.getByRole("button", { name: ruMessages.Ui.Next, exact: true }),
  ).toBeVisible();
  await page.locator('[data-calendar-date="2026-07-22"]').click();
  const localizedDayDialog = page.getByRole("dialog").last();
  await expect(localizedDayDialog.locator('[data-slot="dialog-title"]')).not.toContainText(
    "\u0433.",
  );
  await localizedDayDialog.getByRole("button", { name: ruMessages.Ui.Close, exact: true }).click();
  await navigation.getByRole("button", { name: ruMessages.Ui.Next, exact: true }).click();
  const localizedMonthTitle = (
    await page.locator('[data-demo-id="calendar-month-title"]').textContent()
  )?.trim();
  expect(localizedMonthTitle?.split(/\s+/u)).toHaveLength(2);
  expect(localizedMonthTitle?.endsWith("2026")).toBe(true);
  await navigation.getByRole("button", { name: ruMessages.Ui.Previous, exact: true }).click();
  await selectDialogRadio(page, "language-toggle", "language-dialog", "en");
  await expect(navigation).toContainText("July 2026");

  for (let index = 0; index < 6; index += 1) {
    await navigation.getByRole("button", { name: "Next", exact: true }).click();
  }
  await expect(navigation).toContainText("January 2027");

  await assertLocalRequests();
});

test("@regression @employees edits and clears a dated tag from quick and full Employee editors", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Employees", exact: true }).click();

  await page.locator('[data-demo-id="employees-tag-picker-trigger"]').first().click();
  const tagPopover = page.locator('[data-demo-id="employees-tag-picker-popover"]');
  await expect(tagPopover.locator('input[type="date"]')).toHaveCount(0);
  const firstTagOption = tagPopover.locator("[data-employee-tag-option]").first();
  await expect(firstTagOption).toBeVisible();
  const tagOptionGeometry = await firstTagOption.evaluate((element) => {
    const row = element.getBoundingClientRect();
    return {
      childrenInside: [...element.children].every((child) => {
        const box = child.getBoundingClientRect();
        return box.top >= row.top && box.bottom <= row.bottom;
      }),
      height: row.height,
    };
  });
  expect(tagOptionGeometry.childrenInside).toBe(true);
  expect(tagOptionGeometry.height).toBeGreaterThanOrEqual(44);
  await tagPopover.getByRole("button", { name: "Date for tag Remote" }).click();
  const quickDatePopover = page.locator('[data-demo-id="tag-date-popover"]');
  const quickCalendar = quickDatePopover.locator('[data-demo-id="tag-date-calendar"]');
  await expect(quickDatePopover.locator('input[type="date"]')).toHaveCount(0);
  await expect(quickDatePopover.getByText("Remote", { exact: true })).toHaveCount(0);
  await expect(quickCalendar.locator('[data-day="2026-08-12"]')).toHaveAttribute(
    "data-selected",
    "true",
  );
  await quickCalendar.locator('[data-day="2026-08-15"] button').click();
  await expect(quickDatePopover).toBeHidden();
  await page.keyboard.press("Escape");

  await page.locator('[data-demo-id="employee-edit-button"]').first().click();
  let employeeDialog = page.getByRole("dialog", { name: "Edit Employee" });
  await expect(employeeDialog.locator('input[type="date"]')).toHaveCount(0);
  await employeeDialog.locator('[data-demo-id="employee-draft-tag-picker-trigger"]').click();
  await page.getByRole("button", { name: "Date for tag Remote" }).click();
  let employeeTagDatePopover = page.locator('[data-demo-id="tag-date-popover"]');
  await expect(employeeTagDatePopover.locator('[data-day="2026-08-15"]')).toHaveAttribute(
    "data-selected",
    "true",
  );
  await employeeTagDatePopover.getByRole("button", { name: "Clear date", exact: true }).click();
  await employeeDialog.getByRole("button", { name: "Save", exact: true }).click();

  await page.locator('[data-demo-id="employee-edit-button"]').first().click();
  employeeDialog = page.getByRole("dialog", { name: "Edit Employee" });
  await expect(employeeDialog.locator('input[type="date"]')).toHaveCount(0);
  await employeeDialog.locator('[data-demo-id="employee-draft-tag-picker-trigger"]').click();
  await page.getByRole("button", { name: "Date for tag Remote" }).click();
  employeeTagDatePopover = page.locator('[data-demo-id="tag-date-popover"]');
  await expect(employeeTagDatePopover.locator("[data-selected]")).toHaveCount(0);
  await expect(
    employeeTagDatePopover.getByRole("button", { name: "Clear date", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await employeeDialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await assertLocalRequests();
});

test("@regression @employees uses the configured Tag color as fill without leading marker dots", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Employees", exact: true }).click();

  await page.locator('[data-demo-id="employees-tag-picker-trigger"]').first().click();
  const tagPopover = page.locator('[data-demo-id="employees-tag-picker-popover"]');
  const coloredChip = tagPopover.locator('[data-tag-color-surface][data-tag-color="blue"]').first();
  const neutralChip = tagPopover.locator('[data-tag-color-surface][data-tag-color="none"]').first();
  await expectFilledTagSurface(coloredChip);
  await expectFilledTagSurface(neutralChip);
  expect(await getBackgroundColor(coloredChip)).not.toBe(await getBackgroundColor(neutralChip));
  const tealOption = tagPopover.locator('[data-tag-color-surface][data-tag-color="teal"]');
  await expectFilledTagSurface(tealOption);
  await tealOption.hover();
  await expectFilledTagSurface(tealOption);
  await expect(tagPopover.locator('[data-tag-color-surface] [class~="rounded-full"]')).toHaveCount(
    0,
  );
  await page.keyboard.press("Escape");

  await page.locator('[data-demo-id="employee-tags-button"]').click();
  const catalog = page.getByRole("dialog", { name: "Tags", exact: true });
  const catalogTag = catalog.locator('[data-tag-color-surface][data-tag-color="#7c3aed"]').first();
  await expectFilledTagSurface(catalogTag);
  let tagRow = catalog
    .locator('[data-demo-id="tag-catalog-row"]:has([data-tag-color="#7c3aed"])')
    .first();
  await expect(catalog.locator('[data-demo-id="tag-catalog-row"]').first().locator("..")).toHaveCSS(
    "row-gap",
    "12px",
  );
  await expect(tagRow).toHaveCSS("border-width", "0px");
  await expectTransparentBackground(tagRow);
  await expect(tagRow).toHaveCSS("padding-top", "0px");
  await expect(tagRow).toHaveCSS("padding-right", "0px");
  await expect(tagRow).toHaveCSS("padding-bottom", "0px");
  await expect(tagRow).toHaveCSS("padding-left", "0px");
  const tagRowRestingBackground = await getBackgroundColor(tagRow);
  await expectStableHoverGeometry(tagRow);
  expect(await getBackgroundColor(tagRow)).toBe(tagRowRestingBackground);
  expect(
    await tagRow
      .getByRole("button")
      .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label"))),
  ).toEqual([
    "Drag Accessibility to reorder",
    "Accessibility",
    "View Employees with this Tag",
    "Choose Tag color",
    "Edit tag",
    "Delete tag",
  ]);
  await expect(tagRow.getByRole("button", { name: "Accessibility", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await tagRow.getByRole("button", { name: "Edit tag", exact: true }).click();
  const tagEditor = page.getByRole("dialog", { name: "Edit tag", exact: true });
  await expect(catalog.locator('[data-demo-id="tag-catalog-editor"]')).toHaveCount(0);
  const originalName = await tagEditor.getByLabel("Name", { exact: true }).inputValue();
  tagRow = catalog
    .locator('[data-demo-id="tag-catalog-row"]')
    .filter({ hasText: originalName })
    .first();
  await expect(tagEditor.locator('[data-demo-id="tag-color-trigger"]')).toHaveCount(0);
  await tagEditor.getByLabel("Name", { exact: true }).fill("Cancelled Tag edit");
  await tagEditor.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(catalog.getByText("Cancelled Tag edit", { exact: true })).toHaveCount(0);
  await tagRow.getByRole("button", { name: "Edit tag", exact: true }).click();
  await expect(tagEditor.getByLabel("Name", { exact: true })).toHaveValue(originalName);
  await tagEditor.getByRole("button", { name: "Cancel", exact: true }).click();
  const colorTrigger = tagRow.locator('[data-demo-id="tag-color-trigger"]');
  await colorTrigger.click();
  const palette = page.locator('[data-demo-id="tag-color-dropdown"]');
  const fullPalette = palette.locator('[data-demo-id="tag-color-full-palette"]');
  const opacityControl = palette.locator('[data-demo-id="tag-color-opacity-control"]');
  const exactInput = palette.locator('[data-demo-id="tag-color-exact-input"]');
  const presets = palette.locator('[data-demo-id="tag-color-presets"]');
  await expect(fullPalette).toBeVisible();
  await expect(opacityControl).toBeVisible();
  await expect(exactInput).toBeVisible();
  await expect(presets.getByRole("option")).toHaveCount(9);
  const [fullPaletteBox, opacityBox, exactBox, firstPresetBox, secondPresetBox] = await Promise.all(
    [
      fullPalette.boundingBox(),
      opacityControl.boundingBox(),
      exactInput.boundingBox(),
      presets.getByRole("option").first().boundingBox(),
      presets.getByRole("option").nth(1).boundingBox(),
    ],
  );
  expect(fullPaletteBox).not.toBeNull();
  expect(opacityBox).not.toBeNull();
  expect(exactBox).not.toBeNull();
  expect(firstPresetBox).not.toBeNull();
  expect(secondPresetBox).not.toBeNull();
  expect((fullPaletteBox?.y ?? 0) + (fullPaletteBox?.height ?? 0)).toBeLessThanOrEqual(
    opacityBox?.y ?? 0,
  );
  expect((opacityBox?.y ?? 0) + (opacityBox?.height ?? 0)).toBeLessThanOrEqual(exactBox?.y ?? 0);
  expect((exactBox?.y ?? 0) + (exactBox?.height ?? 0)).toBeLessThanOrEqual(firstPresetBox?.y ?? 0);
  expect(firstPresetBox?.y).toBeCloseTo(secondPresetBox?.y ?? 0, 0);
  await expectFilledTagSurface(
    presets
      .getByRole("option", { name: "Orange", exact: true })
      .locator("[data-tag-color-surface]"),
  );
  await expect(palette.locator('[data-tag-color-surface] [class~="rounded-full"]')).toHaveCount(0);

  const colorFormat = palette.getByLabel("Color format");
  const colorValue = palette.getByLabel("Color value");
  const selectColorFormat = async (name: string) => {
    await colorFormat.click();
    const option = page.getByRole("option", { name, exact: true });
    await option.click();
    await expect(option).toBeHidden();
    // The select restores trigger focus after its menu disappears.
    await expect(colorFormat).toBeFocused();
  };
  await selectColorFormat("HTML Keyword");
  await colorValue.fill("aliceblue");
  await colorValue.press("Enter");
  await expect(tagRow.locator('[data-tag-color="#7c3aed"]')).toBeVisible();
  await applyColorPickerDraft(page);
  await expect(tagRow.locator('[data-tag-color="#f0f8ff"]')).toBeVisible();
  await colorTrigger.click();
  await selectColorFormat("HEX");
  await colorValue.fill("#0F8");
  await colorValue.press("Enter");
  await applyColorPickerDraft(page);
  await expect(tagRow.locator('[data-tag-color="#00ff88"]')).toBeVisible();
  await colorTrigger.click();
  await selectColorFormat("RGB");
  await colorValue.fill("rgb(12, 34, 56)");
  await colorValue.press("Enter");
  await applyColorPickerDraft(page);
  await expect(tagRow.locator('[data-tag-color="#0c2238"]')).toBeVisible();
  await colorTrigger.click();
  await colorValue.fill("rgb(999, 34, 56)");
  await expect(palette.getByText("Enter a valid RGB color.", { exact: true })).toBeVisible();
  await expect(tagRow.locator('[data-tag-color="#0c2238"]')).toBeVisible();
  await expect(palette.getByRole("button", { name: "Apply", exact: true })).toBeDisabled();
  await selectColorFormat("RGBA");
  await colorValue.fill("rgba(124, 58, 237, .5)");
  await colorValue.press("Enter");
  await expect(palette.getByRole("spinbutton", { name: "Opacity (%)", exact: true })).toHaveValue(
    "50",
  );
  await expect(tagRow.locator('[data-tag-color="#0c2238"]')).toBeVisible();
  await applyColorPickerDraft(page);
  await expect(tagRow.locator('[data-tag-color="#7c3aed80"]')).toBeVisible();
  await expect(tagRow.locator('[data-tag-color="#7c3aed80"]')).toHaveCSS(
    "background-color",
    "rgba(124, 58, 237, 0.5)",
  );

  await colorTrigger.click();
  await palette.getByRole("option", { name: "Orange", exact: true }).click();
  await applyColorPickerDraft(page);
  await expect(tagRow.locator('[data-tag-color="#f9731680"]')).toBeVisible();
  await colorTrigger.click();
  await applyColorPickerDraft(page, { color: "Orange", opacity: 100 });
  await expect(tagRow.locator('[data-tag-color="orange"]')).toBeVisible();
  await colorTrigger.click();
  await applyColorPickerDraft(page, { color: "Orange", opacity: 0 });
  await expect(tagRow.locator('[data-tag-color="#f9731600"]')).toHaveCSS(
    "background-color",
    "rgba(249, 115, 22, 0)",
  );
  await colorTrigger.click();
  await palette.getByRole("option", { name: "No color", exact: true }).click();
  await expect(palette.getByRole("slider", { name: "Opacity", exact: true })).toBeDisabled();
  await expect(
    palette.getByRole("spinbutton", { name: "Opacity (%)", exact: true }),
  ).toBeDisabled();
  await palette.getByRole("option", { name: "Orange", exact: true }).click();
  await expect(palette.getByRole("spinbutton", { name: "Opacity (%)", exact: true })).toHaveValue(
    "0",
  );
  await palette.getByRole("option", { name: "No color", exact: true }).click();
  await palette.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(tagRow.locator('[data-tag-color="none"]')).toBeVisible();
  await colorTrigger.click();
  await palette.getByRole("slider", { name: "Choose custom color" }).click({
    position: { x: 210, y: 34 },
  });
  await expect(tagRow.locator('[data-tag-color="none"]')).toBeVisible();
  await applyColorPickerDraft(page);
  const customSurface = tagRow.locator('[data-tag-color^="#"]');
  await expect(customSurface).toBeVisible();
  const customColor = await customSurface.getAttribute("data-tag-color");
  expect(customColor).toMatch(/^#[0-9a-f]{6}$/u);
  await expectFilledTagSurface(customSurface);
  await colorTrigger.click();
  await palette.getByLabel("Hue").fill("12");
  await page.keyboard.press("Escape");
  await expect(tagRow.locator(`[data-tag-color="${customColor}"]`)).toBeVisible();
  await colorTrigger.click();
  await palette.getByRole("spinbutton", { name: "Opacity (%)", exact: true }).fill("17");
  await page
    .locator('[data-demo-id="tag-color-dismiss-layer"]')
    .click({ position: { x: 2, y: 2 } });
  await expect(palette).toBeHidden();
  await expect(colorTrigger).toBeFocused();
  await expect(tagRow.locator(`[data-tag-color="${customColor}"]`)).toBeVisible();
  await tagRow.getByRole("button", { name: "View Employees with this Tag", exact: true }).click();
  const tagEmployees = page.getByRole("dialog", { name: /Employees with Tag/u });
  await expect(tagEmployees.locator('[data-demo-id="tag-employees-list"]')).toBeVisible();
  const taggedEmployeeActions = tagEmployees.locator("[data-employee-card-actions]");
  await expect(taggedEmployeeActions.first()).toBeVisible();
  const taggedEmployeeCount = await taggedEmployeeActions.count();
  await tagEmployees.locator('[data-demo-id="tag-employees-tag-picker-trigger"]').first().click();
  await page.getByRole("checkbox", { name: originalName, exact: true }).click();
  await expect(taggedEmployeeActions).toHaveCount(taggedEmployeeCount - 1);
  await tagEmployees.getByRole("button", { name: "Close", exact: true }).first().click();
  await catalog.getByRole("button", { name: "Close", exact: true }).first().click();

  await selectDialogRadio(page, "theme-toggle", "theme-dialog", "dark");
  await page.locator('[data-demo-id="employees-tag-picker-trigger"]').first().click();
  await expectFilledTagSurface(coloredChip);
  expect(await getBackgroundColor(coloredChip)).not.toBe(await getBackgroundColor(neutralChip));
  await page.keyboard.press("Escape");

  await page.getByRole("tab", { name: "Calendar", exact: true }).click();
  const calendarTag = page.locator(
    '[data-demo-id="calendar-dated-tag-group"][data-color="amber"] [data-tag-color-surface]',
  );
  await expectFilledTagSurface(calendarTag);
  await calendarTag.hover();
  await expectFilledTagSurface(calendarTag);

  await assertLocalRequests();
});

test("@regression @editor @employees adds a tag and applies one date through the bulk Org Editor menu", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await openBlankState(page);
  await replaceWithSyntheticState(page);

  const productUnit = page.locator(
    '[data-org-editor-unit-id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"]',
  );
  const rows = productUnit.locator("[data-org-editor-employee-row]");
  await expect(rows).toHaveCount(2);
  await rows.nth(0).click();
  await rows.nth(1).click({ modifiers: ["Control"] });
  await rows.nth(1).click({ button: "right" });
  const contextMenu = page.locator("[data-org-editor-context-menu]");
  await contextMenu.locator('[data-demo-id="org-editor-employee-tags-action"]').hover();
  const tagPanel = page.locator('[data-demo-id="org-editor-employee-tags-panel"]');
  await expect(tagPanel).toBeVisible();
  await tagPanel.getByRole("checkbox", { name: "Remote", exact: true }).click();
  await tagPanel.getByRole("button", { name: "Date for tag Remote" }).click();
  const bulkTagCalendar = page.locator('[data-demo-id="tag-date-calendar"]');
  await bulkTagCalendar.getByRole("button", { name: "Go to the Next Month", exact: true }).click();
  await bulkTagCalendar.locator('[data-day="2026-08-18"] button').click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await page.getByRole("tab", { name: "Employees", exact: true }).click();
  await page.locator('[data-demo-id="employee-edit-button"]').nth(3).click();
  const employeeDialog = page.getByRole("dialog", { name: "Edit Employee" });
  await employeeDialog.locator('[data-demo-id="employee-draft-tag-picker-trigger"]').click();
  await page.getByRole("button", { name: "Date for tag Remote" }).click();
  await expect(
    page.locator('[data-demo-id="tag-date-calendar"] [data-day="2026-08-18"]'),
  ).toHaveAttribute("data-selected", "true");
  await page.keyboard.press("Escape");
  await employeeDialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await assertLocalRequests();
});

test("@regression @editor @units refines reference placements, explicit layout, and unique hierarchy counts", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openBlankState(page);
  await exerciseRefinedEditor(page);
});

test("@regression @employees previews and commits pointer Tag sorting with cancellation and peer replacement", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openBlankState(page);
  await exercisePointerTagSorting(page);
});

test("@regression @editor @output persists View settings, distribution colors, and matching PNG presentation", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openBlankState(page);
  await exerciseViewSettings(page);
  await page.reload();
  await page.getByRole("button", { name: "View settings", exact: true }).click();
  await expect(page.getByRole("button", { name: "Distributed", exact: true })).toContainText(
    "#7c3aed",
  );
});
