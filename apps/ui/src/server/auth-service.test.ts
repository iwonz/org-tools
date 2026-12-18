import type { PoolClient } from "pg";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { issueFederatedSession, sessionCookie } from "@/server/auth-service";

const validEnvironment = (): NodeJS.ProcessEnv => ({
  NODE_ENV: "test",
  ORG_TOOLS_BACKUP_PATH: "/srv/org-tools/backups",
  ORG_TOOLS_DB_HOST: "postgres",
  ORG_TOOLS_DB_PASSWORD: "database-app-password-with-32-chars",
  ORG_TOOLS_DB_PORT: "5432",
  ORG_TOOLS_DB_SSLMODE: "disable",
  ORG_TOOLS_DB_USER: "org_tools_app",
  ORG_TOOLS_PORT: "3000",
  ORG_TOOLS_PUBLIC_ORIGIN: "http://localhost:3000",
  ORG_TOOLS_SETUP_TOKEN: "setup-token-with-at-least-thirty-two-characters",
  POSTGRES_DB: "org_tools",
});

describe("session cookie", () => {
  beforeEach(() => {
    for (const [name, value] of Object.entries(validEnvironment())) {
      if (value !== undefined) vi.stubEnv(name, value);
    }
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("applies a shorter fixed session lifetime at issuance", () => {
    vi.stubEnv("ORG_TOOLS_SESSION_DAYS", "2");
    expect(sessionCookie("sample")).toContain("Max-Age=172800");
    vi.stubEnv("ORG_TOOLS_SESSION_DAYS", "32");
    expect(() => sessionCookie("sample")).toThrow();
  });

  it.each([
    ["superAdmin", true, true],
    ["superAdmin", false, false],
    ["employee", true, false],
  ] as const)("gates federated %s sign-in when policy is %s", async (role, required, pending) => {
    const query = vi.fn(async (sql: string, params: unknown[]) => {
      if (sql.includes("FROM accounts"))
        return {
          rows: [
            { id: "sample", system_key: role, created_at: new Date(), updated_at: new Date() },
          ],
        };
      if (sql.includes("administrator_policy")) return { rows: [{ require_factor: required }] };
      expect(sql).toContain("factor_pending");
      expect(params[6]).toBe(pending);
      return { rows: [] };
    });
    const session = await issueFederatedSession({ query } as unknown as PoolClient, "sample");
    expect(session.factorPending).toBe(pending);
    if (pending)
      expect(session.absoluteExpiresAt.getTime() - Date.now()).toBeLessThanOrEqual(300000);
  });

  it("retains a sign-in for 31 days", () => {
    expect(sessionCookie("opaque-token")).toContain("Max-Age=2678400");
  });
});
