import { beforeEach, expect, it } from "vitest";
import { snipImport } from "../src/jsx/ppro/ppro";

// A small stand-in for Premiere's project, to check the import rules.
const FILE = "C:\\Sounds\\Boom.wav";
const collection = (items: any[]) => new Proxy(items, { get: (t, k) => (k === "numItems" || k === "numTracks" ? t.length : (t as any)[k]) });
const bin = (name: string): any => {
  const items: any[] = [];
  return { name, type: 2, items, children: collection(items) };
};
let root: any;
let tracks: any[];
const track = (clips: [number, number][] = [], locked = false) => {
  const items: any[] = clips.map(([s, e]) => ({ start: { seconds: s }, end: { seconds: e }, projectItem: null }));
  return {
    items,
    clips: collection(items),
    isLocked: () => locked,
    overwriteClip: (projectItem: any, at: number) => items.push({ start: { seconds: at }, end: { seconds: at + 1 }, projectItem }),
  };
};
beforeEach(() => {
  root = bin("root");
  root.createBin = (n: string) => root.items.push(bin(n));
  tracks = [track(), track(), track()];
  (globalThis as any).app = {
    project: {
      rootItem: root,
      importFiles: ([p]: string[], _: boolean, target: any) => target.items.push({ type: 1, name: "Boom.wav", getMediaPath: () => p.replace(/\\/g, "/") }),
      activeSequence: { getPlayerPosition: () => ({ seconds: 10 }), audioTracks: collection(tracks) },
    },
  };
});

it("uses an existing bin whatever its capitals", () => {
  root.items.push(bin("Sound Effects"));
  expect(snipImport(FILE, 1, "sound effects", false)).toMatchObject({ ok: true, track: -1 });
  expect(root.items).toHaveLength(1);
  expect(root.items[0].items).toHaveLength(1);
});
it("creates the bin when it's missing", () => {
  expect(snipImport(FILE, 1, "Sound Effects", false).ok).toBe(true);
  expect(root.items[0].name).toBe("Sound Effects");
});
it("places on the first free track after A1", () => {
  tracks[1].items.push(...track([[9, 10.5]]).items);
  expect(snipImport(FILE, 1, "SFX", true)).toMatchObject({ track: 2 });
  expect(tracks[2].items).toHaveLength(1);
});
it("falls back to A1, and never overwrites a clip", () => {
  tracks[1].items.push(...track([[10.5, 12]]).items);
  tracks[2].isLocked = () => true;
  expect(snipImport(FILE, 1, "SFX", true).track).toBe(0);
  const r = snipImport(FILE, 1, "SFX", true);
  expect(r).toMatchObject({ ok: true, track: -1 });
  expect(r.message).toMatch(/no free audio track/);
});
it("handles no open sequence", () => {
  (globalThis as any).app.project.activeSequence = null;
  expect(snipImport(FILE, 1, "SFX", true).message).toMatch(/no sequence/);
});
