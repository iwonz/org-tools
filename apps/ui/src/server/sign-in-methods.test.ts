import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type AuthenticatedSession, issueFederatedSession } from "@/server/auth-service";
import { decideRegistration, signInFederated } from "@/server/enrollment";
import { EMPLOYEE_ROLE_ID, SUPER_ADMIN_ROLE_ID } from "@/server/permissions";
import { connectIdentity, disconnectIdentity } from "@/server/sign-in-methods";

const query = vi.hoisted(() => vi.fn());
vi.mock("@/server/database", async (original) => ({
  ...(await original<typeof import("@/server/database")>()),
  getDatabasePool: () => ({ query }),
  withDatabaseTransaction: (operation: (client: { query: typeof query }) => Promise<unknown>) =>
    operation({ query }),
}));
vi.mock("@/server/auth-service", async (original) => ({
  ...(await original<typeof import("@/server/auth-service")>()),
  issueFederatedSession: vi.fn(),
}));

const provider = {
  id: randomUUID(),
  revision: randomUUID(),
  name: "Example",
  enabled: true,
  issuer: "https://login.example.test",
  client_id: "example",
  client_secret: null,
  preset: "custom" as const,
  scopes: "",
};
const identity = {
  email: "taylor@example.test",
  subject: randomUUID(),
  provider_id: provider.id,
  password_hash: null,
  first_name: "",
  last_name: "",
};
const session = { account: { id: randomUUID() }, sessionId: randomUUID() } as AuthenticatedSession;

describe("linked sign-in methods", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    query
      .mockResolvedValue({ rowCount: 1, rows: [] })
      .mockResolvedValueOnce({ rows: [{ manual: false, approval: true }] });
  });

  it("links a verified identity to the active owner without issuing a new session", async () => {
    query.mockResolvedValueOnce({ rows: [{ normalized_email: identity.email }] });
    await connectIdentity(session, provider, identity);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO account_identities"), [
      session.account.id,
      provider.id,
      identity.subject,
      provider.revision,
    ]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("UPDATE sessions"), [
      session.account.id,
      session.sessionId,
    ]);
    expect(issueFederatedSession).not.toHaveBeenCalled();
  });

  it("refuses another email before writing any identity", async () => {
    query.mockResolvedValueOnce({ rows: [{ normalized_email: "another@example.test" }] });
    await expect(connectIdentity(session, provider, identity)).rejects.toMatchObject({
      code: "invalid_credentials",
    });
    expect(query).not.toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO account_identities"),
      expect.anything(),
    );
  });

  it("does not revoke sessions when a protected identity cannot be removed", async () => {
    query
      .mockResolvedValueOnce({ rows: [{ normalized_email: identity.email }] })
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({ rowCount: 0 });
    await expect(disconnectIdentity(session, provider.id)).rejects.toMatchObject({
      code: "invalid_credentials",
    });
    expect(query).not.toHaveBeenCalledWith(
      expect.stringContaining("UPDATE sessions"),
      expect.anything(),
    );
  });

  it.each([EMPLOYEE_ROLE_ID, SUPER_ADMIN_ROLE_ID])(
    "preserves the locally assigned role %s on every provider sign-in",
    async (roleId) => {
      query.mockResolvedValueOnce({ rowCount: 1 }).mockResolvedValueOnce({
        rows: [
          {
            id: session.account.id,
            normalized_email: identity.email,
            role_id: roleId,
            status: "active",
            must_change_password: false,
          },
        ],
      });
      const factorPending = roleId === SUPER_ADMIN_ROLE_ID;
      vi.mocked(issueFederatedSession, { partial: true }).mockResolvedValueOnce({ factorPending });
      expect(await signInFederated(provider, identity)).toMatchObject({ factorPending });
      expect(query).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO audit_events"),
        expect.arrayContaining([factorPending ? "auth.factor.challenge" : "oidc.login"]),
      );
      expect(issueFederatedSession).toHaveBeenCalledWith(expect.anything(), session.account.id);
      expect(query).not.toHaveBeenCalledWith(
        expect.stringContaining("UPDATE accounts"),
        expect.anything(),
      );
    },
  );

  it("keeps a suspended employment out of enrollment", async () => {
    query
      .mockReset()
      .mockResolvedValueOnce({ rows: [identity] })
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ employee_id: randomUUID(), ended: true }] });
    await expect(
      decideRegistration({ query } as unknown as import("pg").PoolClient, randomUUID(), true),
    ).rejects.toThrow(SyntaxError);
    expect(query).not.toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO accounts"),
      expect.anything(),
    );
  });
  it("activates a reviewed OIDC request as Employee even if it previously carried a role", async () => {
    const employee = randomUUID();
    query
      .mockReset()
      .mockResolvedValueOnce({ rows: [{ ...identity, role_id: SUPER_ADMIN_ROLE_ID }] })
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ employee_id: employee }] })
      .mockResolvedValue({ rowCount: 1 });
    await decideRegistration({ query } as unknown as import("pg").PoolClient, randomUUID(), true);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO accounts"), [
      expect.any(String),
      identity.email,
      employee,
      EMPLOYEE_ROLE_ID,
      null,
      provider.id,
    ]);
  });
});
