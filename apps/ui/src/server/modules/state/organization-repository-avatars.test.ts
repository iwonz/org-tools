import { readFile } from "node:fs/promises";
import type { PoolClient } from "pg";
import { expect, it, vi } from "vitest";
import { omitUnchangedAvatars, restoreRetainedAvatars } from "@/lib/modules/state";
import { parseOrganizationDocument } from "@/lib/org-file";
import {
  parseCommand,
  readStoredDocument,
  storedDocument,
  syncAvatars,
} from "@/server/modules/state";

const id = (i: number) => `10000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const image = "data:image/png;base64,AAAA";
const a = { id: id(1), avatarBase64Url: image };
const b = { id: id(2), avatarBase64Url: "data:image/webp;base64,AAAC" };
const empty = { id: a.id, avatarBase64Url: null };
const database = () => {
  const query = vi.fn();
  return { query, client: { query } as unknown as PoolClient };
};

it("keeps the portable document complete while nulling photo fields in the JSONB row", async () => {
  const fixture = JSON.parse(
    await readFile("packages/screenshots/fixtures/synthetic-state.json", "utf8"),
  );
  const document = parseOrganizationDocument(fixture.organization);
  const stored = storedDocument(document);
  expect(stored.employees.every((row) => row.avatarBase64Url === null)).toBe(true);
  const { query, client } = database();
  await syncAvatars(client, [], document.employees, true);
  const [keys, photos] = query.mock.calls[0]?.[1] ?? [];
  const avatars = Object.fromEntries(keys.map((key: string, i: number) => [key, photos[i]]));
  expect(readStoredDocument(stored, avatars)).toEqual(document);
  expect(() => readStoredDocument(stored, { ...avatars, [id(333)]: image })).toThrow();
  expect(() => readStoredDocument(stored, { [keys[0]]: "invalid" })).toThrow();
});

it("reuses 16 MiB of photos on layout saves without an avatar write", async () => {
  const { client, query } = database();
  const photo = `data:image/jpeg;base64,${"A".repeat(16 * 1024)}`;
  const roster = Array.from({ length: 1024 }, (_, i) => ({ id: id(i), avatarBase64Url: photo }));
  const compact = omitUnchangedAvatars(roster, roster);
  expect(JSON.stringify(compact).length).toBeLessThan(128 * 1024);
  const expanded = restoreRetainedAvatars(compact.employees, roster, compact.retainedAvatarIds);
  await syncAvatars(client, roster, expanded.reverse());
  expect(query).not.toHaveBeenCalled();
  expect(expanded[0]?.avatarBase64Url).toBe(photo);
});

it("does not allow incremental writes beyond the aggregate byte limit", async () => {
  const { client, query } = database();
  const roster = Array.from({ length: 64 }, (_, i) => ({
    id: id(i),
    avatarBase64Url: `data:image/png;base64,${"A".repeat(1024 * 1024)}`,
  }));
  await expect(syncAvatars(client, [], roster)).rejects.toThrow(SyntaxError);
  await syncAvatars(client, roster, roster);
  expect(query).not.toHaveBeenCalled();
});

it("batches clears, deletions and changed avatars while leaving unchanged ones alone", async () => {
  const { client, query } = database();
  const c = { ...a, id: id(3) };
  const d = { ...a, id: id(4) };
  await syncAvatars(client, [a, b, c, d], [empty, { ...b, avatarBase64Url: image }, d]);
  expect(query).toHaveBeenCalledTimes(2);
  expect(query.mock.calls[0]?.[1]).toEqual([[a.id, c.id]]);
  expect(query.mock.calls[1]?.[1]).toEqual([[b.id], [image]]);
});

it("can only reuse a visible unchanged image of the same Employee", () => {
  const { employees, retainedAvatarIds } = omitUnchangedAvatars(
    [a, b],
    [a, { ...b, avatarBase64Url: image }],
  );
  expect(employees).toEqual([empty, b]);
  expect(retainedAvatarIds).toEqual([a.id]);
  expect(restoreRetainedAvatars(employees, [a, b], retainedAvatarIds)).toEqual([a, b]);
  expect(restoreRetainedAvatars([empty], [a])).toEqual([empty]);
  const hidden = { id: a.id };
  expect(omitUnchangedAvatars([hidden], [a], retainedAvatarIds)).toEqual({
    employees: [hidden],
    retainedAvatarIds: undefined,
  });
  expect(() => restoreRetainedAvatars([empty], [hidden], [a.id])).toThrow();
  expect(() => restoreRetainedAvatars([hidden], [a], [a.id])).toThrow();
  expect(() => restoreRetainedAvatars([empty], [b], [b.id])).toThrow();
  expect(() => restoreRetainedAvatars([a], [a], [a.id])).toThrow();
});

it("rejects ambiguous retention envelopes", () => {
  const command = {
    type: "organization.patch",
    expectedOrganizationRevision: 2,
    expectedSecurityRevision: 1,
    organization: { employees: [empty] },
  };
  for (const retainedAvatarIds of [[], [a.id, a.id], ["invalid"], 1, null]) {
    expect(() => parseCommand({ ...command, retainedAvatarIds })).toThrow(SyntaxError);
  }
  const valid = { ...command, retainedAvatarIds: [a.id] };
  expect(parseCommand(valid)).toEqual(valid);
});
