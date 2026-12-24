import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { expect, it, vi } from "vitest";
import { AuthService } from "@/server/auth-service";
import { closeDatabasePoolForTests, getDatabasePool } from "@/server/database";
import { AdminService } from "@/server/modules/access";
import { sources } from "@/server/modules/integrations";
import { poll } from "@/server/modules/integrations/sync";
import { OrganizationRepository } from "@/server/organization-repository";
import { EMPLOYEE_ROLE_ID, managedUnitIdsForEmployee } from "@/server/permissions";
import { simulator } from "./server.mjs";

it.skipIf(process.env.ORG_TOOLS_TEST_1C !== "isolated")(
  "commits a fresh review in disposable PostgreSQL and schedules exactly one replay",
  async () => {
    const server = simulator();
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const origin = "http://127.0.0.1:" + server.address().port;
    const request = fetch;
    vi.stubGlobal("fetch", (url, options) =>
      request(url.replace("http://org-tools-onec:8181", origin), options),
    );
    const event = (action, index = 1, date = "2021-01-01") =>
      request(origin + "/zup", {
        method: "POST",
        headers: { origin },
        redirect: "manual",
        body: new URLSearchParams({ action, index, date }),
      });
    try {
      const auth = new AuthService();
      const { sessionToken } = await auth.setup({
        email: "operator@example.test",
        password: randomUUID(),
        setupToken: process.env.ORG_TOOLS_SETUP_TOKEN,
      });
      const session = await auth.authenticate(sessionToken);
      const db = getDatabasePool();
      const repository = new OrganizationRepository();
      const submit = (cmd) => sources(session, cmd);
      const [{ id, revision }] = await submit({
        type: "save",
        id: null,
        revision: null,
        password: "",
        settings: {
          name: "Example",
          profile: "auto",
          url: "http://org-tools-onec:8181/zup/odata/standard.odata",
          user: "",
          minutes: 15,
        },
      });
      const { plan } = await submit({ type: "inspect", id, revision });
      expect(plan.syncTeams).toBe(false);
      plan.syncTeams = true;
      const preview = () => submit({ type: "preview", id, revision, plan });
      const confirm = (digest) => submit({ type: "apply", id, revision, plan, digest });
      const before = await preview();
      expect(before.created).toBe(12);
      expect(before.teams).toHaveLength(3);
      expect(before.held).toBe(false);
      await event("rename");
      await expect(confirm(before.digest)).rejects.toThrow();
      expect((await db.query("SELECT 1 FROM hr_people")).rowCount).toBe(0);
      const [active] = await confirm((await preview()).digest);
      expect(active.enabled).toBe(true);
      expect((await db.query("SELECT 1 FROM hr_people")).rowCount).toBe(12);
      const previous = await repository.read();
      const tick = async () => {
        await db.query("UPDATE hr_sources SET next_run=now() WHERE id=$1", [id]);
        await Promise.all([poll(), poll()]);
      };
      await tick();
      expect((await repository.read()).revision).toBe(previous.revision);
      expect((await submit())[0].history.filter((h) => h.event === "synced")).toHaveLength(2);
      await event("rename");
      await tick();
      const employee = (await repository.read()).organization.employees.find(
        (e) => e.email === "avery1@example.test",
      );
      expect(employee.lastName).toContain("Gray Gray");
      await event("lead", 1, "2021-02-01");
      await tick();
      const led = (await repository.read()).organization;
      const system = (org) => org.views.find((v) => v.kind === "system").structure.units;
      const leadership = managedUnitIdsForEmployee(led, employee.id);
      expect(leadership.direct).toHaveLength(1);
      expect(system(led).find((u) => u.id === leadership.direct[0]).name).toBe("Operations");
      await event("transfer", 1, "2021-03-01");
      await tick();
      const moved = (await repository.read()).organization;
      expect(managedUnitIdsForEmployee(moved, employee.id).direct).toHaveLength(0);
      expect(system(moved).find((u) => u.name === "Design").employeeIds).toContain(employee.id);
      expect(system(moved).find((u) => u.name === "Operations").employeeIds).not.toContain(
        employee.id,
      );
      const created = await new AdminService().execute(session, {
        type: "user.create",
        employeeId: employee.id,
        email: employee.email,
        roleId: EMPLOYEE_ROLE_ID,
      });
      const worker = await auth.login({
        email: employee.email,
        password: created.temporaryPassword,
      });
      const accountId = (await auth.authenticate(worker.sessionToken)).account.id;
      await event("additional", 1, "2022-01-01");
      await tick();
      await event("terminate", 1, "2022-02-01");
      await tick();
      expect((await auth.authenticate(worker.sessionToken)).account.id).toBe(accountId);
      await event("terminate", 13, "2022-03-01");
      await tick();
      await expect(auth.authenticate(worker.sessionToken)).rejects.toThrow();
      const status = async () =>
        (await db.query("SELECT status FROM accounts WHERE id=$1", [accountId])).rows[0].status;
      expect(await status()).toBe("disabled");
      expect(
        system((await repository.read()).organization).flatMap((u) => u.employeeIds),
      ).not.toContain(employee.id);
      expect((await submit())[0].history[0].dismissals).toBe(1);
      await event("cancel");
      await tick();
      const [held] = await submit();
      expect(held.history[0].skipped).toBe(1);
      const approve = { id, revision: held.revision, plan };
      const restored = await submit({ ...approve, type: "preview" });
      expect(restored.rows.some((r) => r.transition === "return")).toBe(true);
      await submit({ ...approve, type: "apply", digest: restored.digest });
      expect(await status()).toBe("disabled");
      const [latest] = await submit();
      const [paused] = await submit({ type: "pause", id, revision: latest.revision });
      expect(paused.enabled).toBe(false);
      await submit({ type: "remove", id, revision: paused.revision });
      expect((await db.query("SELECT 1 FROM hr_people")).rowCount).toBe(0);
    } finally {
      vi.unstubAllGlobals();
      server.close();
      await closeDatabasePoolForTests();
    }
  },
  30000,
);
