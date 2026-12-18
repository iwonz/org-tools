import { afterEach, expect, it, vi } from "vitest";
import { AdministrationDirectory } from "@/client/runtime/access";

const edit = {
  type: "user.access.update",
  roleId: "employee",
  accountId: "sample",
  directGrants: [],
} satisfies import("@org-tools/types").AdminCommand;
const snapshot = {
  accounts: [],
  employees: [],
  roles: [],
  policies: [],
  resources: [],
  enrollment: { requests: [], providers: [], manual: false, approval: true },
};
afterEach(() => vi.unstubAllGlobals());

function deferredResponse() {
  let resolve!: (value: Response) => void;
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function start() {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(snapshot));
  vi.stubGlobal("fetch", fetch);
  const directory = new AdministrationDirectory("session");
  const close = directory.connect();
  return { directory, fetch, close };
}

it("preserves the committed result across a failed refresh and retries only the read", async () => {
  const { directory, fetch } = start();
  await vi.waitFor(() => expect(directory.busy).toBe(false));
  const saved = { temporaryPassword: "one-time" };
  fetch.mockResolvedValueOnce(Response.json(saved)).mockRejectedValueOnce(new Error());
  expect(await directory.command({ type: "user.password.reset", accountId: "sample" })).toEqual(
    saved,
  );
  expect(directory.error).toBe("read");
  expect(await directory.command(edit)).toBeNull();
  fetch.mockResolvedValueOnce(Response.json(snapshot));
  await directory.reload();
  expect(directory.error).toBeNull();
  expect(fetch.mock.calls.map(([, init]) => init.method ?? "GET")).toEqual([
    "GET",
    "POST",
    "GET",
    "GET",
  ]);
  expect(directory.data).toEqual(snapshot);
});

it("rejects overlapping submissions and leaves failed edits available for correction", async () => {
  const { directory, fetch } = start();
  await vi.waitFor(() => expect(directory.busy).toBe(false));
  fetch.mockResolvedValueOnce(new Response(null, { status: 409 }));
  const first = directory.command(edit);
  expect(await directory.command(edit)).toBeNull();
  expect(await first).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(directory.error).toBe("command");
  expect(directory.data).toEqual(snapshot);
  fetch.mockResolvedValueOnce(Response.json({})).mockResolvedValueOnce(Response.json(snapshot));
  expect(await directory.command(edit)).toEqual({});
  expect(directory.error).toBeNull();
});

it("discards a write result after disconnect even if a new mount is already reading", async () => {
  const { directory, fetch, close } = start();
  await vi.waitFor(() => expect(directory.busy).toBe(false));
  const old = deferredResponse();
  const next = deferredResponse();
  fetch.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise);
  const pending = directory.command(edit);
  close();
  directory.connect();
  old.resolve(Response.json({}));
  expect(await pending).toBeNull();
  expect(directory.data).toBeNull();
  expect(directory.busy).toBe(true);
  next.resolve(Response.json(snapshot));
  await vi.waitFor(() => expect(directory.data).toEqual(snapshot));
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("initial read failure is retriable without a directory", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValueOnce(Response.json(snapshot)),
  );
  const directory = new AdministrationDirectory("session");
  directory.connect();
  await vi.waitFor(() => expect(directory.error).toBe("read"));
  await directory.reload();
  expect(directory.data).toEqual(snapshot);
  expect(directory.busy).toBe(false);
});
