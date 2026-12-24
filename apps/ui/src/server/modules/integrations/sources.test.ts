import { describe, expect, it } from "vitest";
import { parseChange } from "./decode";

const settings = {
  name: "Studio",
  url: "https://hr.example.test/odata/standard.odata",
  user: "reader",
  profile: "auto",
  minutes: 15,
};
const draft = { type: "save", id: null, revision: null, settings, password: "fictional" };
describe("employee source configuration", () => {
  it("normalizes the root and permits credential-free local simulation", () => {
    expect(parseChange({ ...draft, settings: { ...settings, url: settings.url + "/" } })).toEqual(
      draft,
    );
    const simulated = {
      ...draft,
      password: "",
      settings: {
        ...settings,
        user: "",
        url: "http://org-tools-onec:8181/erp/odata/standard.odata",
      },
    };
    expect(parseChange(simulated)).toEqual(simulated);
    expect(() => parseChange({ ...simulated, password: "fictional" })).toThrow();
  });
  it.each([
    { minutes: 1 },
    { url: "http://example.test/odata/standard.odata" },
    { url: "https://hr.example.test/odata/standard.odata?x=1" },
    { user: "" },
    { profile: "other" },
    { enabled: true },
  ])("rejects invalid settings", (invalid) => {
    expect(() => parseChange({ ...draft, settings: { ...settings, ...invalid } })).toThrow();
  });
  it("does not accept half identified edits", () => {
    expect(() => parseChange({ ...draft, id: "a" })).toThrow();
    expect(() => parseChange({ ...draft, password: "" })).toThrow();
  });
});
