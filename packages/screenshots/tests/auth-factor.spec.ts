import { createHmac } from "node:crypto";
import { expect, test } from "./browser-test.js";
import {
  authenticateSuperAdministrator,
  configuredOrigin,
  mutationHeaders,
  testAdministrator,
} from "./helpers.js";

// Only use the disposable enrollment generated during this test. Never persist it in traces.
test.use({ trace: "off" });

function testAuthenticator(key: string) {
  const bits = [...key]
    .map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0"))
    .join("");
  const seed = Buffer.from(
    Array.from({ length: 20 }, (_, i) => Number.parseInt(bits.slice(i * 8, i * 8 + 8), 2)),
  );
  let last = -1;
  return async () => {
    // Use consecutive accepted steps and wait for the next real time window when needed.
    while (true) {
      const now = Date.now();
      const counter = Math.max(last + 1, Math.floor((now + 3500) / 30000) - 1);
      if (counter > Math.floor(now / 30000) + 1) {
        await new Promise((resolve) => setTimeout(resolve, 30050 - (now % 30000)));
        continue;
      }
      last = counter;
      const message = Buffer.alloc(8);
      message.writeBigUInt64BE(BigInt(counter));
      const bytes = createHmac("sha1", seed).update(message).digest();
      return String((bytes.readUInt32BE(bytes.readUInt8(19) & 15) & 0x7fffffff) % 1000000).padStart(
        6,
        "0",
      );
    }
  };
}

test("@regression @authentication enrolls an administrator before requiring a second factor", async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  await authenticateSuperAdministrator(page);
  await page.goto("/");
  await page.locator('[data-demo-id="account-menu"]').click();
  await page.getByRole("button", { name: "Sign-in methods" }).click();
  await page.getByRole("button", { name: "Two-step verification" }).click();
  const panel = page.locator('[data-demo-id="factor-settings"]');
  const policy = panel.getByRole("button", { name: "Require codes for all Super Administrators" });
  await expect(policy).toHaveCount(0);
  await panel.locator("#factor-password").fill(testAdministrator.password);
  await panel.getByRole("button", { name: "Set up authenticator" }).click();
  const nextCode = testAuthenticator(await panel.locator("code").innerText());
  await panel.locator("#factor-code").fill(await nextCode());
  await panel.getByRole("button", { name: "Confirm authenticator" }).click();
  await expect(panel.getByText("Authenticator connected")).toBeVisible();
  await policy.click();
  await panel.locator("#factor-password").fill(testAdministrator.password);
  await panel.locator("#factor-code").fill(await nextCode());
  await policy.click();
  await expect(panel.getByText("Codes are required for all Super Administrators.")).toBeVisible();
  const fresh = await browser.newContext({ baseURL: configuredOrigin(), locale: "en-US" });
  try {
    const login = await fresh.newPage();
    await login.goto("/");
    await login.locator("#account-email").fill(testAdministrator.email);
    await login.locator("#account-password").fill(testAdministrator.password);
    await login.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(login.locator("#factor-code")).toBeVisible();
    const pending = await login.request.get("/api/session");
    expect(pending.status()).toBe(401);
    expect(await pending.json()).toEqual({ error: { code: "factor_required" } });
    await login.reload();
    await login.locator("#factor-code").fill(await nextCode());
    await login.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(login.locator('[data-demo-id="account-menu"]')).toBeVisible({ timeout: 30000 });
    await login.close();
  } finally {
    await fresh.close();
    const { csrfToken } = await authenticateSuperAdministrator(page);
    for (const action of ["factor.disable", "factor.remove"]) {
      const response = await page.request.post("/api/auth/methods", {
        data: { action, code: await nextCode(), password: testAdministrator.password },
        headers: mutationHeaders(csrfToken),
      });
      expect(response.ok()).toBe(true);
    }
  }
});
