import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { freePath, logSource, rangeAsWav, safeName, saveClip } from "../src/js/lib/engine/clip";
import { Cancelled, Job, run, ToolError } from "../src/js/lib/engine/run";
import { canChunk, findTools } from "../src/js/lib/engine/tools";
import { findSpans, nameSounds, PeakReader, readPeaks, tidy } from "../src/js/lib/engine/wave";
import { explain, parseQuery, parseTime, watchUrl, withLink } from "../src/js/lib/engine/youtube";

describe("search box", () => {
  it("recognises YouTube links", () => {
    const id = "b9hBHt317mw";
    for (const link of [`https://www.youtube.com/watch?v=${id}`, `youtu.be/${id}`, `https://youtube.com/shorts/${id}?x=1`, `m.youtube.com/watch?a=b&v=${id}`])
      expect(parseQuery(link)).toEqual({ kind: "video", id, at: null });
    expect(parseQuery(`https://youtu.be/${id}?t=1m30s`)).toEqual({ kind: "video", id, at: 90 });
  });
  it("treats everything else as words", () => {
    expect(parseQuery("  vine boom ")).toEqual({ kind: "search", text: "vine boom" });
    expect(parseQuery("https://youtube.com/@someone").kind).toBe("search");
    expect(parseQuery("  ").kind).toBe("empty");
  });
  it("reads times", () => {
    expect(["90", "90s", "1:30", "1m30s", "1:00:05", "2h"].map(parseTime)).toEqual([90, 90, 90, 90, 3605, 7200]);
    expect(parseTime("abc")).toBeNull();
    expect(watchUrl("x", 12.7)).toContain("&t=12s");
  });
});

describe("names", () => {
  it("cleans titles", () => {
    expect(tidy("TRAIL SWOOSH")).toBe("Trail Swoosh");
    expect(tidy("0:14 - Glass Break 💥 (No Copyright)")).toBe("Glass Break");
    expect(tidy("Vine Boom #shorts #meme")).toBe("Vine Boom");
    expect(tidy("धमाका")).toBe("धमाका");
    expect(tidy("💥")).toBe("💥");
  });
  it("makes safe file names", () => {
    expect(safeName('a/b: "c"?*')).toBe("a b c");
    expect(safeName("..\\..\\evil")).not.toMatch(/[\\/]/);
    expect(safeName("CON")).toBe("Sound CON");
    expect(safeName("???")).toBe("Sound");
    expect(safeName("end. . ")).toBe("end");
  });
});

const tone = (peaks: Float32Array, a: number, b: number, v = 0.5) => peaks.fill(v, a * 100, b * 100);

describe("finding sounds", () => {
  it("splits at quiet gaps and keeps padding inside the gaps", () => {
    const p = new Float32Array(1000);
    tone(p, 1, 2);
    tone(p, 2.3, 3);
    tone(p, 6, 7);
    const s = findSpans(p);
    expect(s).toHaveLength(3);
    expect(s[0].start).toBeCloseTo(0.97);
    expect(s[0].end).toBeLessThanOrEqual(s[1].start);
    expect(s[2].end).toBeCloseTo(7.12);
  });
  it("keeps a long fading tail, but not background noise", () => {
    const p = new Float32Array(1000);
    tone(p, 1, 2);
    for (let i = 200; i < 300; i++) p[i] = 0.005 * (1 - (i - 200) / 100); // under the detection level
    expect(findSpans(p)[0].end).toBeGreaterThan(2.7);
    const noisy = new Float32Array(1000).fill(0.004);
    tone(noisy, 1, 2);
    expect(findSpans(noisy)[0].end).toBeCloseTo(2.12);
  });
  it("ignores silence and short clicks", () => {
    const p = new Float32Array(500);
    expect(findSpans(p)).toEqual([]);
    p[100] = 0.5;
    tone(p, 3, 4);
    expect(findSpans(p)).toHaveLength(1);
  });
  it("names from chapters and numbers repeats", () => {
    const chapters = [
      { start: 0, end: 1, title: "<Untitled Chapter 1>" },
      { start: 1, end: 4, title: "TRAIL SWOOSH" },
      { start: 4, end: 9, title: "Hit" },
    ];
    const spans = [{ start: 0.2, end: 0.8 }, { start: 1.1, end: 2 }, { start: 4.1, end: 5 }, { start: 6, end: 7 }];
    expect(nameSounds(spans, chapters, 0, 9, "My Pack").map((s) => s.name)).toEqual(["My Pack", "Trail Swoosh", "Hit 1", "Hit 2"]);
    expect(nameSounds([{ start: 0, end: 5 }], chapters, 4, 5, "T")[0].name).toBe("Hit");
  });
  it("falls back to chapters for continuous audio", () => {
    const chapters = [{ start: 0, end: 5, title: "Intro" }, { start: 5, end: 9, title: "Drop" }];
    expect(nameSounds([{ start: 0, end: 9 }], chapters, 0, 9, "Song").map((s) => s.name)).toEqual(["Intro", "Drop"]);
  });
  it("keeps the number separate from the name", () => {
    const s = nameSounds([{ start: 0, end: 1 }, { start: 2, end: 3 }], [], 0, 4, "constructor");
    expect(s.map((x) => [x.base, x.n, x.name])).toEqual([["constructor", 1, "constructor 1"], ["constructor", 2, "constructor 2"]]);
    expect(nameSounds([{ start: 0, end: 1 }], [], 0, 4, "Boom")[0]).toMatchObject({ n: 0, name: "Boom" });
  });
  it("reads samples split across odd-sized chunks", () => {
    const bytes = new Uint8Array(new Int16Array(160).fill(-16384).buffer);
    const r = new PeakReader(1);
    r.push(bytes.slice(0, 33));
    r.push(bytes.slice(33, 34));
    r.push(bytes.slice(34));
    expect([...r.done()]).toEqual([0.5, 0.5]);
  });
});

describe("dead audio links", () => {
  const use = (good: number, error: () => Error = () => new ToolError("403 Forbidden")) => async (n: number) => {
    if (n < good) throw error();
    return n;
  };
  it("asks for a new link until one works, up to three in all", async () => {
    let n = 0;
    expect(await withLink(0, async () => ++n, use(2))).toBe(2);
    n = 0;
    await expect(withLink(0, async () => ++n, use(9))).rejects.toThrow(/403/);
    expect(n).toBe(2);
  });
  it("doesn't retry what a new link can't fix", async () => {
    let n = 0;
    await expect(withLink(0, async () => ++n, use(9, () => new Error("disk full")))).rejects.toThrow(/disk/);
    await expect(withLink(0, async () => ++n, use(9, () => new Cancelled()))).rejects.toBeInstanceOf(Cancelled);
    expect(n).toBe(0);
  });
});

it("explains common failures plainly", () => {
  expect(explain(new Error("ERROR: [youtube] abc: Sign in to confirm you’re not a bot"))).toMatch(/limiting/);
  expect(explain(new Error("ERROR: [youtube] abc: Private video. Sign in"))).toMatch(/private/);
  expect(explain(new Error("ERROR: [youtube] abc: Something odd https://x.y/z"))).toBe("Something odd");
});

describe("clips (real ffmpeg, local test tone)", () => {
  const tools = findTools();
  let dir = "";
  let src = "";
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "snipetube-"));
    src = path.join(dir, "source.webm");
    // 1 s of tone, 1 s quiet, repeated for 6 s, in the format YouTube serves.
    execFileSync(tools.ffmpeg, ["-v", "error", "-f", "lavfi", "-i", "sine=440:d=6:r=48000", "-af", "volume='if(lt(mod(t,2),1),1,0)':eval=frame", "-c:a", "libopus", src]);
  });
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("finds the tools", () => {
    expect(tools.ffmpeg).toBeTruthy();
    expect(tools.ytdlp).toBeTruthy();
  });
  it("reads a waveform and finds the three tones", async () => {
    const peaks = await readPeaks(tools, src, 0, 6);
    expect(peaks.length).toBeGreaterThan(590);
    expect(findSpans(peaks)).toHaveLength(3);
  });
  it("saves exactly the chosen range, never overwriting", async () => {
    const clip = { src, start: 2, end: 3.5, name: "Test: Tone", folder: path.join(dir, "out"), source: "link" };
    const a = await saveClip(tools, clip);
    const b = await saveClip(tools, clip);
    expect(path.basename(a)).toBe("Test Tone.wav");
    expect(path.basename(b)).toBe("Test Tone (2).wav");
    const pcm = fs.readFileSync(a);
    const data = pcm.indexOf("data") + 8;
    const seconds = (pcm.length - data) / (pcm.readUInt16LE(22) * 2 * 48000);
    expect(pcm.readUInt32LE(24)).toBe(48000);
    expect(seconds).toBeCloseTo(1.5, 2);
    expect(freePath(clip.folder, "Test Tone")).toMatch(/\(3\)/);
  });
  it("leaves nothing behind when it fails", async () => {
    const folder = path.join(dir, "bad");
    await expect(saveClip(tools, { src, start: 50, end: 51, name: "x", folder, source: "" })).rejects.toThrow();
    expect(fs.readdirSync(folder)).toEqual([]);
  });
  it("refuses a clip that came up short, unless it's the end of the video", async () => {
    const clip = { src, start: 5, end: 7, name: "End", folder: path.join(dir, "end"), source: "" };
    await expect(saveClip(tools, clip)).rejects.toThrow(/didn't send all/);
    expect(path.basename(await saveClip(tools, { ...clip, slack: 1.5 }))).toBe("End.wav");
  });
  it("knows whether ffmpeg can fetch in chunks", async () => {
    expect(await canChunk(tools.ffmpeg)).toBe(true);
    expect(await canChunk("no-such-program")).toBe(false);
  });
  it("makes a playable preview", async () => {
    const wav = await rangeAsWav(tools, src, 0, 0.5);
    expect(wav.length).toBe(44 + 0.5 * 192000);
  });
  it("logs sources and defuses formulas", () => {
    logSource(dir, { file: "a.wav", title: '=cmd "x"', channel: "c", url: "u", license: "" });
    logSource(dir, { file: "b.wav", title: "t", channel: "c", url: "u", license: "CC" });
    const rows = fs.readFileSync(path.join(dir, "SnipeTube sources.csv"), "utf8").trim().split("\r\n");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toContain(`"'=cmd ""x"""`);
  });
  it("cancels a running program", async () => {
    const job = new Job();
    const p = run(tools.ffmpeg, ["-v", "error", "-re", "-f", "lavfi", "-i", "sine=d=60", "-f", "null", "-"], { job });
    setTimeout(() => job.cancel(), 200);
    await expect(p).rejects.toBeInstanceOf(Cancelled);
  });
});
