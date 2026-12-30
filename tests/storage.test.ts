import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const DEFAULTS = { folder: "NEW", place: true, volume: 0.8, recent: [] as string[] };
let home = "";
let load: typeof import("../src/js/lib/storage").load;
let save: typeof import("../src/js/lib/storage").save;
let defaultFolder: typeof import("../src/js/lib/storage").defaultFolder;
const write = (name: string, data: string) => {
  fs.mkdirSync(path.join(home, name), { recursive: true });
  fs.writeFileSync(path.join(home, name, "settings.json"), data);
};

beforeEach(async () => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), "snipetube-"));
  vi.stubEnv("APPDATA", home);
  ({ load, save, defaultFolder } = await import("../src/js/lib/storage"));
});
afterEach(() => {
  vi.unstubAllEnvs();
  fs.rmSync(home, { recursive: true, force: true });
});

it("starts with the defaults", () => {
  expect(load(DEFAULTS)).toEqual(DEFAULTS);
});
it("carries settings over from SoundSnip, but uses the new default folder", () => {
  write("SoundSnip", JSON.stringify({ folder: defaultFolder("SoundSnip"), place: false, volume: 0.3 }));
  expect(load(DEFAULTS)).toEqual({ folder: "NEW", place: false, volume: 0.3, recent: [] });
});
it("keeps a folder the user chose", () => {
  write("SoundSnip", JSON.stringify({ folder: "D:\\Sounds" }));
  expect(load(DEFAULTS).folder).toBe("D:\\Sounds");
});
it("prefers its own settings once saved", () => {
  write("SoundSnip", JSON.stringify({ volume: 0.3 }));
  save({ volume: 0.5, recent: ["whoosh"] });
  expect(load(DEFAULTS)).toMatchObject({ volume: 0.5, recent: ["whoosh"] });
});
it("ignores damaged or wrongly typed settings", () => {
  write("SnipeTube", "{oops");
  expect(load(DEFAULTS)).toEqual(DEFAULTS);
  write("SnipeTube", JSON.stringify({ recent: { a: 1 }, volume: "loud", place: false }));
  expect(load(DEFAULTS)).toEqual({ ...DEFAULTS, place: false });
});
