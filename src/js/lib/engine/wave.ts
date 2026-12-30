import { run, type Job } from "./run";
import type { Tools } from "./tools";
import type { Chapter } from "./youtube";

/** Waveform detail: one peak every 10 ms. */
export const PEAKS_PER_SEC = 100;
const RATE = 8000;
const PER_PEAK = RATE / PEAKS_PER_SEC;

/** Reads 16-bit mono samples in chunks of any size and keeps the loudest of each 10 ms. */
export class PeakReader {
  peaks: Float32Array;
  length = 0;
  private max = 0;
  private count = 0;
  private odd = -1;

  constructor(seconds: number) {
    this.peaks = new Float32Array(Math.ceil(seconds * PEAKS_PER_SEC) + PEAKS_PER_SEC);
  }
  push(bytes: Uint8Array) {
    let i = 0;
    if (this.odd >= 0 && bytes.length) {
      this.sample(this.odd | (bytes[0] << 8));
      this.odd = -1;
      i = 1;
    }
    for (; i + 1 < bytes.length; i += 2) this.sample(bytes[i] | (bytes[i + 1] << 8));
    if (i < bytes.length) this.odd = bytes[i];
  }
  private sample(u: number) {
    const v = Math.abs((u << 16) >> 16) / 32768;
    if (v > this.max) this.max = v;
    if (++this.count === PER_PEAK) {
      if (this.length < this.peaks.length) this.peaks[this.length++] = this.max;
      this.max = 0;
      this.count = 0;
    }
  }
  done() {
    return this.peaks.slice(0, this.length);
  }
}

/**
 * YouTube slows one long request to about twice playback speed, but serves 1 MB
 * pieces at full speed. Without this, ten minutes of audio takes minutes to read.
 */
const CHUNKS = ["-request_size", "1048576"];
export const inputArgs = (tools: Tools, src: string, start: number, length: number) => [
  "-hide_banner",
  "-nostdin",
  "-v",
  "error",
  ...(tools.chunked && /^https?:/i.test(src) ? CHUNKS : []),
  "-ss",
  start.toFixed(3),
  "-i",
  src,
  "-vn",
  // After the input, so it counts audio written and not the file's own timestamps.
  "-t",
  length.toFixed(3),
];

/** Stream part of a video's audio through ffmpeg and return its waveform. */
export async function readPeaks(
  tools: Tools,
  src: string,
  start: number,
  length: number,
  job?: Job,
  onProgress?: (peaks: Float32Array, filled: number) => void,
): Promise<Float32Array> {
  const reader = new PeakReader(length);
  await run(tools.ffmpeg, [...inputArgs(tools, src, start, length), "-ac", "1", "-ar", String(RATE), "-f", "s16le", "pipe:1"], {
    job,
    timeoutMs: 180000,
    onData: (d) => {
      reader.push(d);
      onProgress?.(reader.peaks, reader.length);
    },
  });
  return reader.done();
}

export type Span = { start: number; end: number };

/** Find separate sounds: loud stretches divided by at least `gap` seconds of quiet. */
export function findSpans(peaks: Float32Array, gap = 0.25, shortest = 0.05): Span[] {
  let top = 0;
  for (const p of peaks) if (p > top) top = p;
  if (top < 0.003) return [];
  const level = Math.max(top * 0.012, 0.002); // about 38 dB under the loudest point
  const spans: Span[] = [];
  let from = -1;
  let last = -1;
  const close = () => {
    if (from >= 0 && (last + 1 - from) / PEAKS_PER_SEC >= shortest)
      spans.push({ start: from / PEAKS_PER_SEC, end: (last + 1) / PEAKS_PER_SEC });
    from = -1;
  };
  for (let i = 0; i < peaks.length; i++) {
    if (peaks[i] < level) continue;
    if (from >= 0 && (i - last - 1) / PEAKS_PER_SEC >= gap) close();
    if (from < 0) from = i;
    last = i;
  }
  close();

  // Follow each fading tail below the detection level, down to the background noise.
  const noise = Float32Array.from(peaks).sort()[Math.floor(peaks.length * 0.1)];
  const faint = Math.max(top * 0.003, noise * 1.5);
  const total = peaks.length / PEAKS_PER_SEC;
  spans.forEach((s, i) => {
    const limit = Math.round((i < spans.length - 1 ? spans[i + 1].start : total) * PEAKS_PER_SEC);
    let at = Math.round(s.end * PEAKS_PER_SEC);
    const stop = Math.min(limit, at + 1.5 * PEAKS_PER_SEC);
    while (at < stop && peaks[at] > faint) at++;
    s.end = at / PEAKS_PER_SEC;
  });

  // Leave a little air so attacks and tails aren't clipped, without touching a neighbour.
  return spans.map((s, i) => ({
    start: Math.max(i ? (spans[i - 1].end + s.start) / 2 : 0, s.start - 0.03),
    end: Math.min(i < spans.length - 1 ? (s.end + spans[i + 1].start) / 2 : total, s.end + 0.12),
  }));
}

/** `n` numbers sounds that share a `base` name; 0 means the name is unique. */
export type Sound = Span & { name: string; base: string; n: number };

const placeholder = (t: string) => !t.trim() || /^<?untitled chapter/i.test(t);

/** Name the sounds in a stretch of audio, using the video's chapters where it has them. */
export function nameSounds(spans: Span[], chapters: Chapter[], offset: number, length: number, title: string): Sound[] {
  const real = chapters
    .filter((c) => !placeholder(c.title))
    .map((c) => ({ start: Math.max(0, c.start - offset), end: Math.min(length, c.end - offset), title: c.title }))
    .filter((c) => c.end - c.start > 0.05);

  // No quiet gaps (music, talking) but there are chapters: cut at the chapters instead.
  if (spans.length <= 1 && real.length > 1) return number(real.map((c) => ({ start: c.start, end: c.end, base: tidy(c.title) })));

  const named = spans.map((s) => {
    let best = "";
    let most = 0;
    for (const c of real) {
      const shared = Math.min(s.end, c.end) - Math.max(s.start, c.start);
      if (shared > most) {
        most = shared;
        best = c.title;
      }
    }
    return { ...s, base: tidy(best || title) };
  });
  return number(named);
}

function number(sounds: (Span & { base: string })[]): Sound[] {
  const total = new Map<string, number>();
  sounds.forEach((s) => total.set(s.base, (total.get(s.base) ?? 0) + 1));
  const seen = new Map<string, number>();
  return sounds.map((s) => {
    const n = (seen.get(s.base) ?? 0) + 1;
    seen.set(s.base, n);
    return total.get(s.base)! > 1 ? { ...s, n, name: `${s.base} ${n}` } : { ...s, n: 0, name: s.base };
  });
}

/** Clean a chapter or video title for use as a sound's name. */
export function tidy(raw: string): string {
  let t = raw
    .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]/gu, " ")
    .replace(/#\S+/g, " ")
    .replace(/[([{][^)\]}]*(no copyright|copyright free|royalty free|free download|download|hd|hq|4k)[^)\]}]*[)\]}]/gi, " ")
    .replace(/^\s*(\d{1,2}:)?\d{1,2}:\d{2}\s*[-–—:]?\s*/, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—|:.,]+|[\s\-–—|:,]+$/g, "")
    .trim();
  if (!t) t = raw.trim() || "Sound";
  const letters = t.replace(/[^\p{L}]/gu, "");
  if (letters.length > 3 && letters === letters.toUpperCase() && letters !== letters.toLowerCase())
    t = t.toLowerCase().replace(/(^|[\s\-(/])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  return t.length > 70 ? t.slice(0, 70).replace(/\s+\S*$/, "") : t;
}
