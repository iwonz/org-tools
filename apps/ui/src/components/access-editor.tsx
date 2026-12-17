"use client";

import type { AccessAudience, ResourcePolicyKind } from "@org-tools/types";
import { audienceIsWithin } from "@org-tools/types/security";
import { useMemo, useState } from "react";
import {
  HiOutlineBuildingOffice2,
  HiOutlineIdentification,
  HiOutlineMagnifyingGlass,
  HiOutlineRectangleStack,
  HiOutlineShieldCheck,
  HiOutlineTag,
  HiOutlineUserPlus,
} from "react-icons/hi2";
import { type AdminData, type AdminResource, resourceLabel } from "@/components/admin-data";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { PERMISSION_SCOPE_LABEL_KEYS } from "@/i18n/security-labels";
import { useUiText } from "@/i18n/use-ui-text";
import { cn } from "@/lib/utils";

const categories = [
  ["employeeField", "Employee fields", HiOutlineIdentification],
  ["tag", "Tags", HiOutlineTag],
  ["unit", "Units", HiOutlineBuildingOffice2],
  ["staffingSlot", "Staffing slots", HiOutlineUserPlus],
  ["view", "Views", HiOutlineRectangleStack],
] as const;
const empty = (allAuthenticated = false): AccessAudience => ({
  allAuthenticated,
  relations: [],
  roleIds: [],
  userIds: [],
});
const keyOf = (r: AdminResource) => r.kind + ":" + r.id;
type EditorProps = {
  data: AdminData;
  busy: boolean;
  command: (value: object) => Promise<object | null>;
};
type Row = { id: string; label: string; subject: AccessAudience };
const all: Row = { id: "all", label: "", subject: empty(true) };

function AudienceMatrix({
  data,
  kind,
  read,
  write,
  limit,
  onChange,
}: {
  data: AdminData;
  kind: ResourcePolicyKind;
  read: AccessAudience;
  write: AccessAudience;
  limit: { read: AccessAudience; write: AccessAudience };
  onChange: (read: AccessAudience, write: AccessAudience) => void;
}) {
  const t = useUiText();
  const [query, setQuery] = useState("");
  const [count, setCount] = useState(10);
  const relations = (["self", "managedDirect", "managedSubtree"] as const).filter((relation) => {
    if (read.relations.includes(relation) || write.relations.includes(relation)) return true;
    if (kind === "view") return false;
    return relation !== "self" || kind === "employeeField" || kind === "tag";
  });
  const accounts = data.accounts.filter((a) =>
    a.email.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const toggle = (audience: AccessAudience, row: Row, value: boolean): AccessAudience => {
    if (row.subject.allAuthenticated) return empty(value);
    const update = <T extends string>(list: T[], subject: T[]) =>
      value ? [...new Set([...list, ...subject])] : list.filter((id) => !subject.includes(id));
    return {
      allAuthenticated: false,
      roleIds: update(audience.roleIds, row.subject.roleIds),
      userIds: update(audience.userIds, row.subject.userIds),
      relations: update(audience.relations, row.subject.relations),
    };
  };
  const cell = (row: Row, column: "read" | "write") => {
    const writing = column === "write";
    const audience = writing ? write : read;
    const broad = audience.allAuthenticated && !row.subject.allAuthenticated;
    const checked = audienceIsWithin(row.subject, audience);
    const inheritedSubtree =
      row.subject.relations.includes("managedDirect") &&
      audience.relations.includes("managedSubtree");
    const disabled =
      broad ||
      inheritedSubtree ||
      !audienceIsWithin(row.subject, limit[column]) ||
      (writing && !audienceIsWithin(row.subject, read));
    return (
      <Checkbox
        aria-label={row.label + " · " + t(writing ? "Write" : "Read")}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => {
          const next = toggle(audience, row, value === true);
          if (writing) onChange(read, next);
          else if (audienceIsWithin(write, next)) onChange(next, write);
          else if (write.allAuthenticated) onChange(next, empty());
          else {
            const reduced = toggle(write, row, false);
            if (!audienceIsWithin(reduced, next))
              reduced.relations = reduced.relations.filter((r) =>
                audienceIsWithin({ ...empty(), relations: [r] }, next),
              );
            onChange(next, reduced);
          }
        }}
      />
    );
  };
  const row = (entry: Row) => (
    <tr key={entry.id} className="border-t border-border/70 hover:bg-muted/30">
      <th scope="row" className="px-3 py-2.5 text-start font-normal [overflow-wrap:anywhere]">
        {entry.label}
      </th>
      <td className="text-center align-middle">{cell(entry, "read")}</td>
      <td className="text-center align-middle">{cell(entry, "write")}</td>
    </tr>
  );
  const group = (label: string) => (
    <tr>
      <th
        colSpan={3}
        scope="colgroup"
        className="border-y border-border/70 bg-muted/50 px-3 py-2 text-start text-xs font-semibold text-muted-foreground"
      >
        {label}
      </th>
    </tr>
  );
  return (
    <div className="overflow-hidden rounded-xl border">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="bg-muted/50 text-xs text-muted-foreground">
            <th className="p-3 text-start">{t("Audience")}</th>
            <th className="w-1/4 px-1 py-3 sm:w-28">{t("Read")}</th>
            <th className="w-1/4 px-1 py-3 sm:w-28">{t("Write")}</th>
          </tr>
        </thead>
        <tbody>
          {row({ ...all, label: t("All authenticated users") })}
          {group(t("Roles"))}
          {data.roles
            .filter((role) => role.system_key !== "superAdmin")
            .map((role) =>
              row({
                id: role.id,
                label:
                  role.system_key === "manager" && role.name === "Manager"
                    ? t("Manager")
                    : role.system_key === "employee" && role.name === "Employee"
                      ? t("Employee")
                      : role.name,
                subject: { ...empty(), roleIds: [role.id] },
              }),
            )}
          {relations.length > 0 && group(t("Scope"))}
          {relations.map((relation) =>
            row({
              id: relation,
              label: t(PERMISSION_SCOPE_LABEL_KEYS[relation]),
              subject: { ...empty(), relations: [relation] },
            }),
          )}
          {group(t("Users"))}
          <tr>
            <td className="p-2" colSpan={3}>
              <Input
                type="search"
                aria-label={t("Search accounts")}
                placeholder={t("Search accounts")}
                className="h-9"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCount(10);
                }}
              />
            </td>
          </tr>
          {accounts.slice(0, count).map((account) =>
            row({
              id: account.id,
              label: account.email,
              subject: { ...empty(), userIds: [account.id] },
            }),
          )}
          {!accounts.length && (
            <tr>
              <td className="p-3 text-muted-foreground" colSpan={3}>
                {t("No matches")}
              </td>
            </tr>
          )}
          {accounts.length > count && (
            <tr>
              <td colSpan={3}>
                <Button variant="ghost" size="sm" onClick={() => setCount(count + 10)}>
                  {t("Show more")}
                </Button>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function PolicyEditor({
  data,
  resource,
  command,
  busy,
  title,
  onDirty,
}: EditorProps & { resource: AdminResource; title: string; onDirty: (dirty: boolean) => void }) {
  const t = useUiText();
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const getPolicy = (r: AdminResource) =>
    data.policies.find((p) => p.resource_kind === r.kind && p.resource_id === r.id);
  const stored = getPolicy(resource);
  const visited = new Set<string>();
  let parentId = resource.parentId;
  let boundary: { policy: AdminData["policies"][number]; name: string } | undefined;
  while (parentId && !visited.has(parentId)) {
    visited.add(parentId);
    const unit = data.resources.find((r) => r.kind === "unit" && r.id === parentId);
    if (!unit) break;
    const policy = getPolicy(unit);
    if (policy) {
      boundary = { policy, name: unit.label };
      break;
    }
    parentId = unit.parentId;
  }
  const limit = {
    read: boundary?.policy.read_audience ?? empty(true),
    write: boundary?.policy.write_audience ?? empty(true),
  };
  const closed = resource.defaultAudience === "closed";
  const initial = {
    read: stored?.read_audience ?? (closed ? empty() : limit.read),
    write: stored?.write_audience ?? (closed ? empty() : limit.write),
    hideEmployeesWhenUnread: stored?.hide_employees_when_unread ?? false,
  };
  const [draft, setDraft] = useState<typeof initial | null>(null);
  const current = draft ?? initial;
  const update = (value: typeof initial | null) => {
    const dirty = value !== null && JSON.stringify(initial) !== JSON.stringify(value);
    onDirty(dirty);
    setDraft(dirty ? value : null);
    setError(false);
    setSaved(false);
  };
  const save = async () => {
    const result = await command({
      ...current,
      resourceId: resource.id,
      resourceKind: resource.kind,
      type: "policy.update",
    });
    if (!result) {
      setError(true);
      return;
    }
    update(null);
    setSaved(true);
  };
  return (
    <section className="min-w-0 rounded-xl border bg-card p-3 md:p-4">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-44">
          <h2 className="font-semibold [overflow-wrap:anywhere]">{title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Access policies combine permissions with resource audiences.")}
          </p>
          {boundary && (
            <p className="mt-1 text-xs font-medium text-signal">
              {t("Limited by {name}", { name: boundary.name })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <span className="text-sm text-signal" role="status">
              {t("Saved")}
            </span>
          )}
          {draft && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => update(null)}>
              {t("Cancel")}
            </Button>
          )}
          <Button size="sm" disabled={!draft || busy} onClick={() => void save()}>
            {t("Save")}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {t("Check the read, write and inherited limits.")}
        </p>
      )}
      {resource.kind === "tag" && (
        <label htmlFor="admin-restrictive-tag" className="mb-3 flex items-center gap-2 text-sm">
          <Checkbox
            id="admin-restrictive-tag"
            checked={current.hideEmployeesWhenUnread}
            onCheckedChange={(value) =>
              update({ ...current, hideEmployeesWhenUnread: value === true })
            }
          />
          {t("Hide Employees with unreadable Tag")}
        </label>
      )}
      <fieldset disabled={busy} className="min-w-0">
        <AudienceMatrix
          data={data}
          kind={resource.kind}
          limit={limit}
          read={current.read}
          write={current.write}
          onChange={(read, write) => update({ ...current, read, write })}
        />
      </fieldset>
      <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
        <HiOutlineShieldCheck className="size-4 shrink-0 text-signal" />
        {t(
          "Super Administrators always have access. Clear all choices to restrict access to them.",
        )}
      </p>
    </section>
  );
}

export function AccessEditor(props: EditorProps) {
  const t = useUiText();
  const { resources, policies } = props.data;
  const [kind, setKind] = useState<ResourcePolicyKind>("employeeField");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [dirty, setDirty] = useState(false);
  const [count, setCount] = useState(50);
  const options = useMemo(() => {
    const index = new Map(resources.map((r) => [keyOf(r), r]));
    const configured = new Set(policies.map((p) => p.resource_kind + ":" + p.resource_id));
    const label = (resource?: AdminResource) => (resource ? resourceLabel(resource, t) : "");
    return resources
      .filter((r) => r.kind === kind)
      .map((resource) => {
        const context = [
          label(index.get("view:" + resource.viewId)),
          label(index.get("unit:" + resource.parentId)),
        ]
          .filter(Boolean)
          .join(" · ");
        return {
          resource,
          context,
          name: label(resource),
          configured: configured.has(keyOf(resource)),
        };
      });
  }, [kind, policies, resources, t]);
  const filtered = options.filter((o) =>
    (o.name + " " + o.context).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const active = filtered.find((o) => o.resource.id === selected) ?? filtered[0];
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap gap-2">
        {categories.map(([id, key, Icon]) => (
          <Button
            key={id}
            size="sm"
            aria-pressed={kind === id}
            disabled={dirty && kind !== id}
            onClick={() => {
              if (id !== kind) {
                setSelected("");
                setKind(id);
                setQuery("");
                setCount(50);
              }
            }}
            variant={kind === id ? "default" : "outline"}
          >
            <Icon />
            {t(key)}
            <span className="text-xs tabular-nums opacity-75" aria-hidden="true">
              {resources.filter((r) => r.kind === id).length}
            </span>
          </Button>
        ))}
      </div>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(14rem,0.42fr)_minmax(0,1fr)]">
        <section
          className="grid min-w-0 gap-2 rounded-xl border bg-card p-2"
          aria-label={t("Resource")}
        >
          <div className="relative">
            <HiOutlineMagnifyingGlass className="absolute start-3 top-3 size-4 text-muted-foreground" />
            <Input
              type="search"
              disabled={dirty}
              className="ps-9"
              aria-label={t("Search resources")}
              placeholder={t("Search resources")}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected("");
                setCount(50);
              }}
            />
          </div>
          <div className="grid max-h-52 gap-1 overflow-auto lg:max-h-[60vh]">
            {filtered.slice(0, count).map((o) => (
              <button
                type="button"
                key={o.resource.id}
                aria-pressed={active === o}
                disabled={dirty}
                className={cn(
                  "flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-start text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  o === active && "bg-accent font-semibold text-signal hover:bg-accent",
                )}
                onClick={() => setSelected(o.resource.id)}
              >
                <span className="min-w-0 truncate">
                  {o.name}
                  {o.context && (
                    <span className="block truncate text-xs font-normal text-muted-foreground">
                      {o.context}
                    </span>
                  )}
                </span>
                {o.configured && (
                  <HiOutlineShieldCheck
                    aria-label={t("Configured policies")}
                    className="size-4 shrink-0 text-signal"
                  />
                )}
              </button>
            ))}
            {!active && <p className="p-3 text-sm text-muted-foreground">{t("No resources")}</p>}
            {filtered.length > count && (
              <Button variant="ghost" size="sm" onClick={() => setCount(count + 50)}>
                {t("Show more")}
              </Button>
            )}
          </div>
        </section>
        {active && (
          <PolicyEditor
            key={keyOf(active.resource)}
            {...props}
            resource={active.resource}
            title={[active.name, active.context].filter(Boolean).join(" · ")}
            onDirty={setDirty}
          />
        )}
      </div>
    </div>
  );
}
