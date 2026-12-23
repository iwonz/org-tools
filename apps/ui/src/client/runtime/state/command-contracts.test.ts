import type {
  EffectiveAccess,
  OrganizationCommand,
  OutputCommand,
  SessionBootstrap,
} from "@org-tools/types";
import { allowedTabs } from "@org-tools/types/security";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authorizeOutput,
  reconcilePreferences,
  sendAdminCommand,
  sendEmployeeImport,
  sendOrganizationCommand,
  writeAccountUi,
} from "@/client/runtime/state";
import { createBlankOrgToolsState } from "@/lib/org-file";
import { parseAdminCommand } from "@/server/modules/access";
import { parseCommand } from "@/server/modules/state";

const { organization, ui } = createBlankOrgToolsState();
const edit = {
  type: "organization.replace",
  organization,
  expectedOrganizationRevision: 2,
  expectedSecurityRevision: 1,
  expectedOrganizationHash: "1a".repeat(32),
} satisfies OrganizationCommand;

afterEach(() => vi.unstubAllGlobals());

describe("command envelopes", () => {
  it("restricts imports to the selected fields, rule flags and exact revisions", async () => {
    const command = {
      type: "employee.import" as const,
      expectedOrganizationRevision: 1,
      expectedSecurityRevision: 1,
      rules: { phone: false, username: false, updateExisting: false },
      rows: [{ firstName: "Jo" }],
    };
    const post = vi.fn().mockResolvedValue(Response.json({ created: 1, updated: 0 }));
    vi.stubGlobal("fetch", post);
    expect(await sendEmployeeImport("sample", command)).toEqual({
      ok: true,
      value: { created: 1, updated: 0 },
    });
    expect(parseCommand(JSON.parse(post.mock.calls[0]?.[1].body))).toEqual(command);
    const configured = {
      ...command,
      rules: { groups: [["email"], ["firstName", "lastName"]], updateExisting: true },
    };
    expect(parseCommand(configured)).toEqual(configured);
    for (const invalid of [
      { rows: [] },
      { rows: [null] },
      { rows: [[]] },
      { rows: Array(20001).fill({}) },
      ...[
        [],
        [[]],
        [[""]],
        [["email", "email"]],
        ["email"],
        [[1]],
        Array(9).fill(["firstName"]),
        [Array.from({ length: 9 }, (_, i) => String(i))],
      ].map((groups) => ({ rules: { groups, updateExisting: true } })),
      { rules: { ...command.rules, groups: [["email"]] } },
      { source: "raw" },
      { rules: { phone: true } },
      { rules: { phone: 1, username: true } },
      { expectedSecurityRevision: 0 },
    ]) {
      expect(() => parseCommand({ ...command, ...invalid })).toThrow(SyntaxError);
    }
  });
  it("accepts a complete document or projected patch for subsequent validation", () => {
    expect(parseCommand(edit)).toEqual(edit);
    const patch = {
      type: "organization.patch",
      organization,
      expectedOrganizationRevision: 3,
      expectedSecurityRevision: 1,
    } satisfies OrganizationCommand;
    expect(parseCommand(patch)).toEqual(patch);
  });
  it.each([
    null,
    {},
    { type: "unknown" },
    { ...edit, extra: true },
    { ...edit, organization: [] },
    { ...edit, expectedOrganizationHash: "short" },
    { ...edit, expectedSecurityRevision: 0 },
    { ...edit, expectedOrganizationRevision: 1.25 },
    { ...edit, expectedOrganizationRevision: Number.MAX_SAFE_INTEGER + 1 },
    { type: "download.request", organization },
  ])("rejects invalid command %#", (command) => {
    expect(() => parseCommand(command)).toThrow(SyntaxError);
  });
  it.each([{}, { accountId: "other" }, { securityRevision: 2 }, { organizationRevision: 2 }])(
    "checks both revisions and account during reconciliation %j",
    async (delta) => {
      const baseline = {
        account: { id: "current" },
        securityRevision: 1,
        organizationRevision: 1,
        projection: organization,
      } as SessionBootstrap;
      const request = vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({
            accountId: "current",
            organizationRevision: 1,
            securityRevision: 1,
            ui,
            ...delta,
          }),
        )
        .mockResolvedValueOnce(Response.json({ account: { id: "refreshed" } }));
      vi.stubGlobal("fetch", request);
      const result = await reconcilePreferences(baseline);
      expect(request.mock.calls[0]?.[0]).toBe("/api/ui");
      if (Object.keys(delta).length) {
        expect(request.mock.calls[1]?.[0]).toBe("/api/session");
        expect(result.account.id).toBe("refreshed");
      } else {
        expect(result.projection).toBe(baseline.projection);
        expect(result.ui).toEqual(ui);
        expect(request).toHaveBeenCalledTimes(1);
      }
    },
  );
  it("preserves conflict status and routes administrative and UI writes", async () => {
    const post = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 409 }))
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(Response.json({ eventId: "3", ui }));
    vi.stubGlobal("fetch", post);
    expect(await sendOrganizationCommand("sample", edit)).toEqual({ ok: false, status: 409 });
    const policy = { type: "registration.policy", manual: false, approval: true } as const;
    await sendAdminCommand("sample", policy);
    await writeAccountUi("sample", ui);
    expect(
      post.mock.calls.map(([path, options]) => [
        path,
        options.method,
        options.headers["X-Org-Tools-CSRF"],
      ]),
    ).toEqual([
      ["/api/commands", "POST", "sample"],
      ["/api/admin", "POST", "sample"],
      ["/api/ui", "PUT", "sample"],
    ]);
    expect(parseCommand(JSON.parse(post.mock.calls[0]?.[1].body))).toEqual(edit);
    expect(parseAdminCommand(JSON.parse(post.mock.calls[1]?.[1].body))).toEqual(policy);
  });
  it.each<OutputCommand["type"]>(["download.request", "image.request"])(
    "requires explicit permission for %s",
    async (type) => {
      const post = vi
        .fn()
        .mockResolvedValueOnce(Response.json({ allowed: true }))
        .mockResolvedValueOnce(Response.json({}))
        .mockResolvedValueOnce(new Response(null, { status: 403 }));
      vi.stubGlobal("fetch", post);
      await authorizeOutput("sample", type);
      expect(parseCommand(JSON.parse(post.mock.calls[0]?.[1].body))).toEqual({ type });
      await expect(authorizeOutput("sample", type)).rejects.toThrow();
      await expect(authorizeOutput("sample", type)).rejects.toThrow();
      await expect(authorizeOutput("", type)).rejects.toThrow();
      expect(post).toHaveBeenCalledTimes(3);
    },
  );
});

it("orders eligible tabs independently of grant order", () => {
  const access: EffectiveAccess = {
    grants: [],
    isSuperAdmin: false,
    managedDirectUnitIds: [],
    managedSubtreeUnitIds: [],
  };
  expect(allowedTabs(access)).toEqual([]);
  expect(
    allowedTabs({
      ...access,
      grants: [
        { permission: "calendar.read", scope: "all" },
        { permission: "view.read", scope: "all" },
      ],
    }),
  ).toEqual(["orgEditor", "calendar"]);
  expect(allowedTabs({ ...access, isSuperAdmin: true })).toEqual([
    "employees",
    "units",
    "orgEditor",
    "calendar",
    "export",
    "administration",
  ]);
});
