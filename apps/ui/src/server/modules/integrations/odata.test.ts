import { expect, it, vi } from "vitest";
import { allowedRoot, Reader, schemaFrom } from "./odata";

it("limits reads to approved roots", () => {
  const root = "https://hr.example.test/odata/standard.odata";
  vi.stubEnv("ORG_TOOLS_1C_ROOTS", root);
  try {
    expect(allowedRoot(root)).toBe(true);
    expect(allowedRoot(root.replace("hr.", "other."))).toBe(false);
    expect(allowedRoot(root + "/other")).toBe(false);
  } finally {
    vi.unstubAllEnvs();
  }
});
it("refuses an incomplete document and inconsistent pages", async () => {
  expect(() => schemaFrom("<Edmx><EntitySet Name='A'/>")).toThrow();
  const request = vi
    .fn()
    .mockResolvedValueOnce(new Response("2"))
    .mockResolvedValueOnce(Response.json({ value: [{ id: 1 }] }))
    .mockResolvedValueOnce(Response.json({ value: [] }));
  const reader = new Reader("https://example.test", "", request);
  await expect(reader.rows("Catalog_People", ["id"])).rejects.toThrow();
  expect(request.mock.calls[0]?.[1]).toMatchObject({
    redirect: "error",
    method: "GET",
    cache: "no-store",
  });
  await expect(reader.rows("../private", ["id"])).rejects.toThrow();
  expect(request).toHaveBeenCalledTimes(3);
});
it("rejects a count change during reads", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(new Response("1"))
    .mockResolvedValueOnce(Response.json({ value: [{ id: 1 }] }))
    .mockResolvedValueOnce(new Response("0"));
  await expect(
    new Reader("https://example.test", "", request).rows("Staff", ["id"]),
  ).rejects.toThrow();
});
