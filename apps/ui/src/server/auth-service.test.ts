import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sessionCookie } from "@/server/auth-service";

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

  it("retains a sign-in for 31 days", () => {
    expect(sessionCookie("opaque-token")).toContain("Max-Age=2678400");
  });
});
