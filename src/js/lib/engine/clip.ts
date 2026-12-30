import { fs, path } from "../cep/node";
import { run, ToolError, type Job } from "./run";
import type { Tools } from "./tools";
import { inputArgs } from "./wave";

// Opus files start a few ms late; pad that gap so every clip is exactly as long as chosen.
const ALIGN = "aresample=async=1:first_pts=0";

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

/** A file name Windows and macOS both accept. */
export function safeName(raw: string): string {
  const s = raw
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 110)
    .replace(/[. ]+$/, "");
  return !s || RESERVED.test(s) ? "Sound" + (s ? " " + s : "") : s;
}

export function freePath(folder: string, name: string, ext = ".wav"): string {
  let file = path.join(folder, name + ext);
  for (let n = 2; fs.existsSync(file); n++) file = path.join(folder, `${name} (${n})${ext}`);
  return file;
}

/** Length of a 48 kHz 16-bit WAV written by saveClip. */
function wavSeconds(file: string): number {
  const bytes = fs.readFileSync(file);
  const data = bytes.indexOf("data");
  return data < 0 ? 0 : (bytes.length - data - 8) / (bytes.readUInt16LE(22) * 2 * 48000);
}

type Clip = {
  /** Seconds the clip may fall short, when it runs to the end of a video whose length is rounded. */
  slack?: number;
  src: string; start: number; end: number; name: string; folder: string; source: string };

/** Save only [start, end] as a 48 kHz WAV, the format Premiere handles best. */
export async function saveClip(tools: Tools, c: Clip, job?: Job): Promise<string> {
  const length = c.end - c.start;
  if (!(length > 0.02)) throw new ToolError("The selection is too short.");
  fs.mkdirSync(c.folder, { recursive: true });
  const file = freePath(c.folder, safeName(c.name));
  const temp = file.replace(/\.wav$/, ".part");
  const fade = Math.min(0.005, length / 4); // stops clicks at the cut points
  try {
    await run(
      tools.ffmpeg,
      [
        ...inputArgs(tools, c.src, c.start, length),
        "-af",
        `${ALIGN},afade=t=in:d=${fade},afade=t=out:st=${(length - fade).toFixed(4)}:d=${fade}`,
        "-ar",
        "48000",
        "-c:a",
        "pcm_s16le",
        "-metadata",
        `title=${c.name}`,
        "-metadata",
        `comment=${c.source}`,
        "-f",
        "wav",
        "-y",
        temp,
      ],
      { job, timeoutMs: 180000 },
    );
    // ffmpeg reports success even if YouTube stops sending partway, so check the length.
    if (wavSeconds(temp) < length - 0.05 - (c.slack ?? 0)) throw new ToolError("YouTube didn't send all of this part. Try again.");
    fs.renameSync(temp, file);
    return file;
  } catch (e) {
    try {
      fs.unlinkSync(temp);
    } catch {
      /* it was never written */
    }
    throw e;
  }
}

/** The same range as raw 16-bit stereo, for previewing when the stream won't play directly. */
export async function rangeAsWav(tools: Tools, src: string, start: number, end: number, job?: Job): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  await run(tools.ffmpeg, [...inputArgs(tools, src, start, end - start), "-af", ALIGN, "-ac", "2", "-ar", "48000", "-f", "s16le", "pipe:1"], {
    job,
    onData: (d) => {
      chunks.push(new Uint8Array(d));
      size += d.length;
    },
  });
  const wav = new Uint8Array(44 + size);
  const v = new DataView(wav.buffer);
  const text = (at: number, s: string) => [...s].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt(0)));
  text(0, "RIFF");
  v.setUint32(4, 36 + size, true);
  text(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, 48000, true);
  v.setUint32(28, 192000, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  text(36, "data");
  v.setUint32(40, size, true);
  let at = 44;
  for (const c of chunks) {
    wav.set(c, at);
    at += c.length;
  }
  return wav;
}

// Leading = + - @ would run as a formula if the list is opened in Excel.
const cell = (s: string) => `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;

/** Keep a list of where every sound came from, for credits and copyright checks. */
export function logSource(folder: string, row: { file: string; title: string; channel: string; url: string; license: string }) {
  const file = path.join(folder, "SnipeTube sources.csv");
  const head = fs.existsSync(file) ? "" : "\uFEFFfile,video,channel,link,license,date\r\n";
  const date = new Date().toISOString().slice(0, 10);
  const line = [path.basename(row.file), row.title, row.channel, row.url, row.license || "not stated", date].map(cell).join(",");
  fs.appendFileSync(file, head + line + "\r\n", "utf8");
}
