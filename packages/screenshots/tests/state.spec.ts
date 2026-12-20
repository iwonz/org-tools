import type { AuditPage, OrgToolsState, SessionBootstrap } from "@org-tools/types";
import { expect, test } from "./browser-test.js";
import {
  authenticateSuperAdministrator,
  expectLocalRequestsOnly,
  openBlankState,
  replaceStateFromFile,
  replaceWithSyntheticState,
  resetServerState,
  syntheticStatePath,
  waitForAccountUi,
} from "./helpers.js";

const configuredOrigin = () =>
  process.env.ORG_TOOLS_PUBLIC_ORIGIN ??
  process.env.ORG_TOOLS_BASE_URL ??
  `http://127.0.0.1:${process.env.ORG_TOOLS_PORT ?? "3000"}`;

const mutationHeaders = (csrfToken: string, origin = configuredOrigin()) => ({
  "Content-Type": "application/json",
  Origin: origin,
  "Sec-Fetch-Site": "same-origin",
  "X-Org-Tools-CSRF": csrfToken,
});

test("@core @regression @state writes organization and per-account UI automatically", async ({
  page,
}) => {
  await openBlankState(page);
  await expect(page).toHaveURL(/\/$/u);

  await replaceWithSyntheticState(page);
  await page.getByRole("tab", { name: "Employees", exact: true }).click();
  await page.locator('[data-demo-id="employee-model-button"]').click();
  const modelDialog = page.getByRole("dialog", { name: "Employee model", exact: true });
  await modelDialog.getByRole("tab", { name: "Display", exact: true }).click();
  await modelDialog
    .locator("#employee-display-employees-format")
    .fill("{fullName}\nPersisted display");
  const organizationWrite = page.waitForResponse((response) => {
    if (
      response.request().method() !== "POST" ||
      new URL(response.url()).pathname !== "/api/commands" ||
      !response.ok()
    ) {
      return false;
    }
    const payload = response.request().postDataJSON() as {
      organization?: { employeeDisplayLineGaps?: { employees?: number } };
    } | null;
    return payload?.organization?.employeeDisplayLineGaps?.employees === 9;
  });
  await modelDialog.locator('[data-demo-id="employee-display-employees-line-gap"]').fill("9");
  await organizationWrite;
  await modelDialog.getByRole("button", { name: "Close", exact: true }).first().click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitForAccountUi(page);
  await expect(page.locator('[data-demo-id="employees-list"]')).toContainText("Persisted display");
  await expect(
    page.locator('[data-demo-id="employees-list"] [data-employee-display-content]').first(),
  ).toHaveAttribute("data-employee-display-line-gap", "9");

  const uiWrite = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      new URL(response.url()).pathname === "/api/ui" &&
      response.ok(),
  );
  await page.getByRole("tab", { name: "Calendar", exact: true }).click();
  await uiWrite;
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitForAccountUi(page);
  await expect(page.getByRole("tab", { name: "Calendar", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("@regression @state saves targeted edits and rejects stale revisions", async ({ page }) => {
  await replaceStateFromFile(page, syntheticStatePath, false);
  const read = async () =>
    (await (await page.request.get("/api/session")).json()) as SessionBootstrap;
  const before = await read();
  const headers = mutationHeaders(before.csrfToken);
  const post = (data: unknown) => page.request.post("/api/commands", { headers, data });
  const view = before.projection.views[0],
    unit = view?.structure.units[0],
    tag = before.projection.tags[0];
  if (!view || !unit || !tag) throw new Error();
  const updatedAt = new Date().toISOString();
  const move = {
    viewIndex: 0,
    viewId: view.id,
    unitIndex: 0,
    unitId: unit.id,
    x: unit.x + 10,
    y: unit.y - 3,
    updatedAt,
    viewUpdatedAt: updatedAt,
  };
  const command = {
    type: "organization.move",
    move,
    expectedOrganizationRevision: before.organizationRevision,
    expectedSecurityRevision: before.securityRevision,
  };
  expect(
    (await post({ ...command, expectedSecurityRevision: before.securityRevision + 1 })).status(),
  ).toBe(409);
  expect((await post({ ...command, move: { ...move, unitId: view.id } })).status()).toBe(400);
  const change = {
    viewId: view.id,
    viewIndex: 0,
    updatedAt,
    kind: "unit.update",
    index: 0,
    row: { ...unit, name: "Revised unit" },
  };
  const updateUnit = {
    type: "organization.view",
    change,
    expectedOrganizationRevision: before.organizationRevision,
    expectedSecurityRevision: before.securityRevision,
  };
  expect(
    (
      await post({ ...updateUnit, change: { ...change, row: { ...change.row, id: view.id } } })
    ).status(),
  ).toBe(400);
  const moved = await post(command);
  expect(moved.ok(), await moved.text()).toBe(true);
  expect(await moved.json()).toEqual({
    move,
    organizationRevision: before.organizationRevision + 1,
    securityRevision: before.securityRevision,
  });
  expect((await post(command)).status()).toBe(409);
  expect((await post(updateUnit)).status()).toBe(409);
  const edit = { collection: "tags", index: 0, row: { ...tag, label: "Revised label" } };
  const update = {
    type: "organization.edit",
    edit,
    expectedOrganizationRevision: before.organizationRevision + 1,
    expectedSecurityRevision: before.securityRevision,
  };
  const saved = await post(update);
  expect(saved.ok(), await saved.text()).toBe(true);
  const result = await saved.json();
  expect(result.edit).toEqual(edit);
  expect(result).not.toHaveProperty("projection");
  expect((await post(update)).status()).toBe(409);
  const after = await read();
  expect(after.organizationRevision).toBe(before.organizationRevision + 2);
  expect(after.projection.views[0]?.structure.units[0]).toEqual({
    ...unit,
    x: move.x,
    y: move.y,
    updatedAt,
  });
  expect(after.projection.views[0]?.updatedAt).toBe(updatedAt);
  expect(after.projection.tags[0]).toEqual(edit.row);
  expect(after.projection.employees).toEqual(before.projection.employees);
  for (const [action, target] of [
    ["unit.update", unit.id],
    ["tag.update", tag.id],
  ] as const) {
    const audit = await page.request.get("/api/admin/audit", {
      params: { action, result: "succeeded" },
    });
    expect(((await audit.json()) as AuditPage).events[0]).toMatchObject({
      actorAccountId: before.account.id,
      targetIds: [target],
    });
  }
});

test("@regression @state synchronizes organization and UI between authenticated tabs", async ({
  page,
  context,
}) => {
  await page.goto(await resetServerState(page), { waitUntil: "domcontentloaded" });
  const secondPage = await context.newPage();
  await secondPage.goto("/", { waitUntil: "domcontentloaded" });

  await replaceWithSyntheticState(page);
  await expect(secondPage.getByText("Product", { exact: true }).first()).toBeVisible();

  await page.getByRole("tab", { name: "Employees", exact: true }).click();
  await secondPage.getByRole("tab", { name: "Employees", exact: true }).click();
  await secondPage
    .locator('[data-demo-id="employees-search"]')
    .getByRole("searchbox")
    .fill("Avery");
  await expect(
    page.locator('[data-demo-id="employees-search"]').getByRole("searchbox"),
  ).toHaveValue("Avery");

  await page.locator('[data-demo-id="employee-model-button"]').click();
  const modelDialog = page.getByRole("dialog", { name: "Employee model", exact: true });
  await modelDialog.getByRole("tab", { name: "Display", exact: true }).click();
  await modelDialog
    .locator("#employee-display-employees-format")
    .fill("{fullName}\nSynchronized display");
  await modelDialog.getByRole("button", { name: "Close", exact: true }).first().click();
  await expect(secondPage.locator('[data-demo-id="employees-list"]')).toContainText(
    "Synchronized display",
  );
});

test("@regression @state @editor saves a new View before its account selection", async ({
  page,
  context,
}) => {
  await page.clock.install();
  await openBlankState(page);
  const peer = await context.newPage();
  const events = peer.waitForResponse("**/api/events");
  await peer.goto("/", { waitUntil: "domcontentloaded" });
  await events;
  const view = '[data-demo-id="org-editor-view-select"]';
  await expect(peer.locator(view)).toHaveText("Units");

  const order: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "PUT" || new URL(request.url()).pathname !== "/api/ui") return;
    const ui = request.postDataJSON() as OrgToolsState["ui"];
    if (ui.editor.views.length === 2) order.push("selection");
  });
  page.on("response", (response) => {
    if (new URL(response.url()).pathname === "/api/commands" && response.ok())
      order.push("document");
  });
  await page.route(
    "**/api/commands",
    async (route) => {
      // Let the UI debounce expire before the server can see the new View.
      await page.clock.fastForward(500);
      await route.continue();
    },
    { times: 1 },
  );

  const name = "Planning";
  await page.getByRole("button", { name: "Create View", exact: true }).click();
  await page.getByRole("textbox", { name: "View name" }).fill(name);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect.poll(() => order.length).toBe(2);
  expect(order).toEqual(["document", "selection"]);
  await expect(peer.locator(view)).toHaveText(name);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(view)).toHaveText(name);
  await peer.close();
});

test("@regression @state @editor cancels a pending selection when View creation fails", async ({
  page,
}) => {
  await page.clock.install();
  await openBlankState(page);
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && new URL(request.url()).pathname === "/api/ui")
      writes.push(request.url());
  });
  await page.evaluate(() => {
    const send = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (input !== "/api/commands") return send(input, init);
      return Promise.resolve(new Response(null, { status: 503 }));
    };
  });

  await page.getByRole("button", { name: "Create View", exact: true }).click();
  await page.getByRole("textbox", { name: "View name" }).fill("Unsaved");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.locator('[data-demo-id="state-write-error"]')).toBeVisible();
  await page.clock.fastForward(500);
  await waitForAccountUi(page);
  expect(writes).toEqual([]);
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.locator('[data-demo-id="org-editor-view-select"]')).toHaveText("Units");
});

test("@regression @state @editor preserves an arrow across a delayed account UI refresh", async ({
  page,
}) => {
  const events = page.waitForResponse("**/api/events");
  await openBlankState(page);
  await events;
  const canvas = page.locator('[data-demo-id="org-editor-canvas"]');
  const arrows = canvas.locator('[data-canvas-element-type="arrow"]');
  await expect(canvas).toBeVisible();

  const expandSidebar = async () => {
    const session = await page.request.get("/api/session");
    const { csrfToken, ui } = (await session.json()) as { csrfToken: string; ui: object };
    const result = await page.request.put("/api/ui", {
      data: { ...ui, sidebarCollapsed: false },
      headers: mutationHeaders(csrfToken),
    });
    expect(result.ok()).toBe(true);
  };

  // Return the previous preferences only after the browser has submitted the new arrow.
  const command = page.waitForRequest("**/api/commands");
  const saved = page.waitForResponse("**/api/commands");
  // Selecting the tool can save UI before drawing finishes. Only the selection write
  // makes it safe to submit a newer preference from the other client.
  const uiSaved = page.waitForResponse(async (response) => {
    const request = response.request();
    if (request.method() !== "PUT" || new URL(response.url()).pathname !== "/api/ui") {
      return false;
    }
    const ui = request.postDataJSON() as OrgToolsState["ui"];
    const selected = ui.editor.views
      .flatMap((view) => view.selectedItems)
      .find((item) => item.type === "element");
    return (
      !!selected && selected.elementId === (await arrows.getAttribute("data-canvas-element-id"))
    );
  });
  const delivered = page.waitForResponse(
    (response) =>
      response.request().method() === "GET" && new URL(response.url()).pathname === "/api/ui",
  );
  let onSnapshot = () => {};
  const snapshot = new Promise<void>((resolve) => {
    onSnapshot = resolve;
  });
  let delayed = false;
  await page.route("**/api/ui", async (route) => {
    if (delayed || route.request().method() !== "GET") return route.continue();
    delayed = true;
    const response = await route.fetch();
    onSnapshot();
    await command;
    await route.fulfill({ response });
  });
  await expandSidebar();
  await snapshot;
  await page.locator('[data-canvas-tool="arrow"]').click();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Editor canvas geometry is unavailable.");
  await page.mouse.move(box.x + 400, box.y + 330);
  await page.mouse.down();
  await page.mouse.move(box.x + 600, box.y + 400, { steps: 4 });
  await page.mouse.up();
  expect((await delivered).ok()).toBe(true);
  expect(Object.keys(await (await delivered).json()).sort()).toEqual([
    "accountId",
    "organizationRevision",
    "securityRevision",
    "ui",
  ]);
  expect((await saved).ok()).toBe(true);
  expect((await uiSaved).ok()).toBe(true);
  await waitForAccountUi(page);
  await expect(arrows).toHaveCount(1);

  // A subsequent, current peer preference must apply without clearing undo history.
  await expect(page.locator('[data-demo-id="app-sidebar"]')).toHaveAttribute(
    "data-collapsed",
    "true",
  );
  await expandSidebar();
  await expect(page.locator('[data-demo-id="app-sidebar"]')).toHaveAttribute(
    "data-collapsed",
    "false",
  );

  await page.keyboard.press("Control+z");
  await expect(arrows).toHaveCount(0);
  await page.keyboard.press("Control+Shift+z");
  await expect(arrows).toHaveCount(1);
  await waitForAccountUi(page);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(arrows).toHaveCount(1);
});

test("@core @regression @access @state requires exact authenticated CSRF, origin, media type, and UI shape", async ({
  page,
}) => {
  const assertLocalRequests = await expectLocalRequestsOnly(page);
  await page.goto(await resetServerState(page), { waitUntil: "domcontentloaded" });
  const bootstrap = await authenticateSuperAdministrator(page);
  const session = await page.request.get("/api/session");
  expect(session.ok()).toBe(true);
  expect(session.headers()["cache-control"]).toBe("no-store");
  const current = (await session.json()) as { csrfToken: string; ui: object };

  const uiWrite = await page.request.put("/api/ui", {
    data: { ...current.ui, sidebarCollapsed: false },
    headers: mutationHeaders(current.csrfToken),
  });
  expect(uiWrite.ok()).toBe(true);

  const malformed = await page.request.put("/api/ui", {
    data: { unexpected: true },
    headers: mutationHeaders(current.csrfToken),
  });
  expect(malformed.status()).toBe(400);
  expect(await malformed.json()).toEqual({ error: { code: "invalid_input" } });

  const wrongCsrf = await page.request.put("/api/ui", {
    data: current.ui,
    headers: mutationHeaders("wrong-token"),
  });
  expect(wrongCsrf.status()).toBe(403);
  expect(await wrongCsrf.json()).toEqual({ error: { code: "invalid_request" } });

  const remote = await page.request.put("/api/ui", {
    data: current.ui,
    headers: mutationHeaders(bootstrap.csrfToken, "https://remote.example.test"),
  });
  expect(remote.status()).toBe(403);
  expect(await remote.json()).toEqual({ error: { code: "invalid_request" } });
  await assertLocalRequests();
});
