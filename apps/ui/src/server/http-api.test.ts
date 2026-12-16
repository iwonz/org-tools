import { describe, expect, it } from "vitest";

import { attachSessionCookie, remainingSessionCookie } from "@/server/http-api";

describe("authenticated session cookie renewal", () => {
  it("retains the opaque cookie for only the persisted lifetime remaining", () => {
    const now = new Date("2026-11-27T12:00:00.000Z");
    const expiresAt = new Date("2026-11-27T12:00:10.900Z");

    expect(remainingSessionCookie("opaque-token", expiresAt, now)).toContain("Max-Age=10");
  });

  it("preserves a route-owned clearing cookie", async () => {
    const response = new Response("{}", {
      headers: { "Set-Cookie": "org-tools-id=; Path=/; Max-Age=0" },
      status: 200,
    });

    const result = attachSessionCookie(
      response,
      "org-tools-id=opaque-token; Path=/; HttpOnly; SameSite=Strict; Max-Age=10",
    );

    expect(result.headers.get("set-cookie")).toBe("org-tools-id=; Path=/; Max-Age=0");
    expect(await result.text()).toBe("{}");
  });
});
