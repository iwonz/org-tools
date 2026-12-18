import { afterEach, expect, it, vi } from "vitest";
import { copyTextToClipboard, downloadBlob } from "@/client/features/output";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("releases a download URL and element even if activation fails", () => {
  const remove = vi.fn();
  const click = () => {
    throw new Error("cancelled");
  };
  vi.stubGlobal("document", {
    createElement: () => ({ remove, click }),
    body: { appendChild: vi.fn() },
  });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:local");
  const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  expect(() => downloadBlob(new Blob(), "sample.txt")).toThrow("cancelled");
  expect(remove).toHaveBeenCalledOnce();
  expect(revoke).toHaveBeenCalledWith("blob:local");
});

it("removes the temporary clipboard field after failure", async () => {
  const remove = vi.fn();
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("document", {
    createElement: () => ({ remove, style: {}, select: vi.fn() }),
    body: { appendChild: vi.fn() },
    execCommand: () => {
      throw new Error("cancelled");
    },
  });
  await expect(copyTextToClipboard("sample")).rejects.toThrow("cancelled");
  expect(remove).toHaveBeenCalledOnce();
});
