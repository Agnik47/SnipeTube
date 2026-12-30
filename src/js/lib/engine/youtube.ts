import { Cancelled, run, ToolError, type Job } from "./run";
import type { Tools } from "./tools";

export type Result = { id: string; title: string; channel: string; duration: number; views: number };
export type Chapter = { start: number; end: number; title: string };
export type Video = Result & { stream: string; chapters: Chapter[]; license: string; openedAt: number };

export type Query = { kind: "search"; text: string } | { kind: "video"; id: string; at: number | null } | { kind: "empty" };

const ID = /^[\w-]{11}$/;

/** "90", "90s", "1m30s", "1h2m3s" or "1:30" as seconds. */
export function parseTime(s: string | null): number | null {
  if (!s) return null;
  const t = s.trim();
  if (/^\d+(\.\d+)?s?$/.test(t)) return parseFloat(t);
  if (/^\d+(:\d{1,2}){1,2}(\.\d+)?$/.test(t)) return t.split(":").reduce((a, p) => a * 60 + parseFloat(p), 0);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
  return m && m[0] ? +(m[1] || 0) * 3600 + +(m[2] || 0) * 60 + +(m[3] || 0) : null;
}

/** Decide whether the search box holds a YouTube link or words to search for. */
export function parseQuery(input: string): Query {
  const text = input.trim();
  if (!text) return { kind: "empty" };
  if (/^(https?:\/\/)?([\w-]+\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(text)) {
    try {
      const u = new URL(/^https?:/i.test(text) ? text : "https://" + text);
      const parts = u.pathname.split("/").filter(Boolean);
      const id = /youtu\.be$/i.test(u.hostname)
        ? parts[0]
        : u.searchParams.get("v") || (/^(shorts|embed|live|v)$/.test(parts[0]) ? parts[1] : "");
      if (id && ID.test(id)) return { kind: "video", id, at: parseTime(u.searchParams.get("t") || u.searchParams.get("start")) };
    } catch {
      /* not a usable link: search for it as text */
    }
  }
  return { kind: "search", text };
}

export const watchUrl = (id: string, at = 0) =>
  `https://www.youtube.com/watch?v=${id}` + (at >= 1 ? `&t=${Math.floor(at)}s` : "");

const base = (tools: Tools) => [
  "--ignore-config",
  "--no-warnings",
  "--no-playlist",
  "--socket-timeout",
  "15",
  ...(tools.node ? ["--js-runtimes", `node:${tools.node}`] : []),
];

const toResult = (v: any): Result => ({
  id: String(v.id),
  title: String(v.title || "Untitled"),
  channel: String(v.channel || v.uploader || "Unknown channel"),
  duration: Number(v.duration) || 0,
  views: Number(v.view_count) || 0,
});

export async function search(tools: Tools, text: string, count: number, job?: Job): Promise<Result[]> {
  const out = await run(
    tools.ytdlp,
    [...base(tools), "--flat-playlist", "--print", "%(.{id,title,channel,uploader,duration,view_count})j", "--", `ytsearch${count}:${text}`],
    { job },
  );
  const rows: Result[] = [];
  for (const line of out.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const r = toResult(JSON.parse(line));
    // Channels and live streams have no length, so there is nothing to cut.
    if (ID.test(r.id) && r.duration > 0) rows.push(r);
  }
  return rows;
}

/** Ask YouTube for a video's details and its audio-only stream. Saves nothing. */
export async function openVideo(tools: Tools, id: string, job?: Job): Promise<Video> {
  const out = await run(
    tools.ytdlp,
    [
      ...base(tools),
      "--simulate",
      "-f",
      "bestaudio[acodec=opus]/bestaudio/best",
      "--print",
      "%(.{id,title,channel,uploader,duration,view_count,chapters,license,url})j",
      "--",
      watchUrl(id),
    ],
    { job },
  );
  const v = JSON.parse(out.trim().split(/\r?\n/)[0]);
  if (!v.url) throw new ToolError("No audio stream");
  return {
    ...toResult(v),
    stream: v.url,
    license: v.license || "",
    chapters: (v.chapters || []).map((c: any) => ({ start: +c.start_time || 0, end: +c.end_time || 0, title: String(c.title || "") })),
    openedAt: Date.now(),
  };
}

/**
 * Use a video's audio link, swapping in a new one if YouTube refuses it. Some
 * links are dead on arrival and all expire within hours; the same link never
 * recovers, but a new one nearly always works.
 */
export async function withLink<V, T>(video: V, renew: () => Promise<V>, use: (v: V) => Promise<T>, tries = 3): Promise<T> {
  for (let n = 1; ; n++) {
    try {
      return await use(video);
    } catch (e) {
      // Only a tool failing is worth a new link; a full disk, say, is not.
      if (n >= tries || e instanceof Cancelled || !(e instanceof ToolError) || /Could not start/.test(e.message)) throw e;
      video = await renew();
    }
  }
}

/** Turn a tool's error text into something worth showing. */
export function explain(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/ENOENT|Could not start/i.test(m)) return "yt-dlp or ffmpeg could not be started. Check Settings.";
  if (/confirm you.re not a bot|HTTP Error 429|rate.?limit/i.test(m)) return "YouTube is limiting requests right now. Wait a while and try again.";
  if (/confirm your age|age.?restricted/i.test(m)) return "This video is age-restricted, so it can't be opened without an account.";
  if (/private video/i.test(m)) return "This video is private.";
  if (/not available in your country|geo.?restrict/i.test(m)) return "This video isn't available in your country.";
  if (/video unavailable|has been removed|no longer available/i.test(m)) return "This video is no longer available.";
  if (/getaddrinfo|Failed to resolve|URLError|timed out|Connection/i.test(m)) return "Couldn't reach YouTube. Check your internet connection.";
  if (/403|Forbidden/i.test(m)) return "YouTube refused the audio. Open the video again; if it keeps happening, update yt-dlp.";
  if (/Requested format|No audio stream|Unable to extract|nsig|challenge/i.test(m)) return "YouTube changed something. Update yt-dlp and try again.";
  const last = m.split(/\r?\n/).filter(Boolean).pop() || "Unknown error";
  return last.replace(/https?:\/\/\S+/g, "").replace(/^ERROR:\s*(\[[^\]]+\]\s*([\w-]+:\s*)?)?/i, "").trim().slice(0, 200);
}
