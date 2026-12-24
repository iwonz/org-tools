import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { expect, it, vi } from "vitest";
import { AuthService } from "@/server/auth-service";
import { closeDatabasePoolForTests, getDatabasePool } from "@/server/database";
import { sources } from "@/server/modules/integrations";
import { poll } from "@/server/modules/integrations/sync";
import { OrganizationRepository } from "@/server/organization-repository";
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
      const preview = () => submit({ type: "preview", id, revision, plan });
      const confirm = (digest) => submit({ type: "apply", id, revision, plan, digest });
      const before = await preview();
      expect(before.created).toBe(12);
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
