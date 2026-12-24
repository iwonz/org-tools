import { createHash } from "node:crypto";
import type { OrganizationDocument } from "@org-tools/types";
import { uiMessage } from "@/i18n/messages";
import type { Plan, ReviewRow, Transition } from "@/lib/modules/integrations";
import type { Person, Snapshot } from "./adapter";
import { type Link, reconcile } from "./plan";

export type Account = { id: string; employee_id: string; role: string; status: string };
export function decide(
  source: string,
  data: Snapshot,
  org: OrganizationDocument,
  plan: Plan,
  links: Link[],
  accounts: Account[],
  manual: boolean,
) {
  const people = new Map(links.filter((l) => l.source_id === source).map((l) => [l.person_id, l]));
  const cards = new Map(org.employees.map((e) => [e.id, e]));
  const access = new Map(accounts.map((a) => [a.employee_id, a]));
  const ready: Person[] = [];
  const rows: ReviewRow[] = [];
  const updates = new Map<string, Link>();
  const actions = new Map<string, Transition>();
  const checkpoints = new Map<string, Link["checkpoint"]>();
  const disable: string[] = [];
  const known = new Set<string>();
  const history = data.capability === "history";
  const missing = uiMessage("Incomplete employment history.");
  for (const p of data.people) {
    const link = people.get(p.key);
    known.add(p.key);
    if (!link && p.ended) continue;
    const previous = link?.checkpoint;
    const account = link && access.get(link.employee_id);
    const fingerprint = createHash("sha256").update(JSON.stringify(p.jobs)).digest("hex");
    const next = { jobs: p.jobs.map((j) => j.id), fingerprint, ended: p.ended };
    const transition: Transition | null = !link
      ? "hire"
      : p.ended
        ? previous?.ended
          ? null
          : "termination"
        : previous?.ended
          ? "return"
          : history && previous && previous.fingerprint !== fingerprint
            ? "transfer"
            : null;
    const row: ReviewRow = {
      key: p.key,
      name:
        [p.values.FirstName, p.values.LastName].filter(Boolean).join(" ") ||
        p.values.Description ||
        p.key,
      status: "skipped",
    };
    if (transition) row.transition = transition;
    const ids = new Set(p.employments);
    if (
      link &&
      (!cards.has(link.employee_id) ||
        (previous && (!history || previous.jobs.some((id) => !ids.has(id)))))
    ) {
      rows.push({ ...row, issue: missing });
      continue;
    }
    if (transition) {
      const policy = plan.actions[transition];
      if (policy === "ignore" || (!manual && (policy === "review" || (p.ended && !previous)))) {
        rows.push({
          ...row,
          issue: uiMessage(policy === "ignore" ? "Ignored by rule" : "Pending review"),
        });
        continue;
      }
      actions.set(p.key, transition);
    }
    if (p.ended && link) {
      if (previous?.ended) continue;
      if (account && account.role !== "employee") {
        rows.push({ ...row, issue: uiMessage("Protected administrator account.") });
        actions.delete(p.key);
        continue;
      }
      if (account?.status === "active") disable.push(account.id);
      updates.set(p.key, { ...link, checkpoint: next });
      rows.push({ ...row, status: "linked" });
      continue;
    }
    ready.push(p);
    if (history) checkpoints.set(p.key, next);
  }
  for (const [key, link] of people) {
    if (known.has(key) || link.checkpoint?.ended) continue;
    const card = cards.get(link.employee_id);
    rows.push({
      key,
      name: card ? [card.firstName, card.lastName].join(" ") : key,
      status: "skipped",
      issue: missing,
    });
  }
  const result = reconcile(source, { ...data, people: ready }, org, plan, links);
  for (const link of result.attach) people.set(link.person_id, link);
  for (const row of result.summary.rows) {
    const action = actions.get(row.key);
    if (action) row.transition = action;
    if (row.status === "skipped") {
      actions.delete(row.key);
      continue;
    }
    const link = people.get(row.key);
    const next = checkpoints.get(row.key);
    if (
      link &&
      next &&
      (link.checkpoint?.fingerprint !== next.fingerprint || link.checkpoint.ended !== next.ended)
    )
      updates.set(row.key, { ...link, checkpoint: next });
  }
  rows.push(...result.summary.rows);
  const events = new Map<Transition, string[]>();
  for (const [key, action] of actions) {
    const employee = people.get(key)?.employee_id;
    if (!employee) continue;
    const ids = events.get(action) ?? [];
    ids.push(employee);
    events.set(action, ids);
  }
  const dismissals = events.get("termination")?.length ?? 0;
  return {
    ...result,
    events,
    updates: [...updates.values()],
    disable,
    summary: {
      ...result.summary,
      rows,
      dismissals,
      skipped: rows.filter((r) => r.status === "skipped").length,
    },
  };
}
