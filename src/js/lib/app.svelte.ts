import { childProcess, fs, os } from "./cep/node";
import { logSource, saveClip } from "./engine/clip";
import { Cancelled, Job, run, ToolError } from "./engine/run";
import { canChunk, findTools, type Tools } from "./engine/tools";
import { findSpans, nameSounds, PEAKS_PER_SEC, readPeaks, tidy, type Sound } from "./engine/wave";
import { explain, openVideo, parseQuery, search, watchUrl, withLink, type Result, type Video } from "./engine/youtube";
import { player } from "./player.svelte";
import * as storage from "./storage";
import { evalTS } from "./utils/bolt";

/** Long videos are read in parts, so an hour-long mix doesn't stream in full. */
export const PART = 600;
const PAGE = 20;
const MAX_RESULTS = 60;
const STREAM_LIFE = 3 * 3600 * 1000;

export const settings = $state(
  storage.load({
    folder: storage.defaultFolder(),
    bin: "Sound Effects",
    place: true,
    addChannel: true,
    sfx: true,
    volume: 0.8,
    recent: [] as string[],
  }),
);
export const saveSettings = () => storage.save($state.snapshot(settings));

type Toast = { id: number; text: string; kind: "ok" | "warn" | "error" };

class App {
  tools: Tools = $state({ ytdlp: "", ffmpeg: "", node: "", chunked: false });
  toolVersion = $state("");
  ready = $state(false);

  query = $state("");
  searched = $state("");
  searching = $state(false);
  results: Result[] = $state.raw([]);
  searchError = $state("");
  canLoadMore = $state(false);

  openId = $state("");
  opening = $state(false);
  video: Video | null = $state.raw(null);
  openError = $state("");
  part = $state(0);
  peaks: Float32Array = $state.raw(new Float32Array(0));
  peaksRead = $state(0);
  reading = $state(false);
  sounds: Sound[] = $state.raw([]);
  current = $state(-1);

  start = $state(0);
  end = $state(0);
  name = $state("");
  private named = false;

  importing = $state(false);
  toast: Toast | null = $state(null);

  private searchJob: Job | null = null;
  private openJob: Job | null = null;
  private cache: Record<string, Video> = {};
  private toastTimer = 0;

  partStart = $derived(this.part * PART);
  partLength = $derived(this.video ? Math.min(PART, this.video.duration - this.part * PART) : 0);
  parts = $derived(this.video ? Math.max(1, Math.ceil(this.video.duration / PART)) : 1);

  init() {
    player.setVolume(settings.volume);
    player.onerror = (e) => {
      delete this.cache[this.openId]; // reopening the video then gets a fresh link
      this.say(explain(e), "error");
    };
    this.checkTools();
  }
  checkTools() {
    if (typeof fs.statSync !== "function") return;
    this.tools = findTools();
    this.ready = !!(this.tools.ytdlp && this.tools.ffmpeg);
    if (this.tools.ffmpeg) canChunk(this.tools.ffmpeg).then((yes) => (this.tools.chunked = yes));
    if (this.tools.ytdlp)
      run(this.tools.ytdlp, ["--ignore-config", "--version"])
        .then((v) => (this.toolVersion = v.trim()))
        .catch(() => (this.toolVersion = ""));
  }

  say(text: string, kind: Toast["kind"] = "ok") {
    this.toast = { id: Date.now(), text, kind };
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toast = null), kind === "ok" ? 3500 : 7000);
  }

  async submit() {
    const q = parseQuery(this.query);
    if (q.kind === "empty" || !this.ready) return;
    if (q.kind === "video") return this.open(q.id, false, q.at);
    settings.recent = [q.text, ...settings.recent.filter((r) => typeof r === "string" && r.toLowerCase() !== q.text.toLowerCase())].slice(0, 6);
    saveSettings();
    await this.runSearch(q.text, PAGE);
  }
  /** Back to the start page. */
  home() {
    this.searchJob?.cancel();
    this.close();
    this.query = this.searched = this.searchError = "";
    this.results = [];
    this.searching = this.canLoadMore = false;
  }
  loadMore() {
    return this.runSearch(this.searched, this.results.length + PAGE);
  }
  private async runSearch(text: string, count: number) {
    this.searchJob?.cancel();
    const job = (this.searchJob = new Job());
    const more = count > PAGE;
    this.searching = true;
    this.searchError = "";
    this.searched = text;
    if (!more) this.results = [];
    const words = settings.sfx && !/\b(sounds?|sfx|effects?)\b/i.test(text) ? text + " sound effect" : text;
    count = Math.min(count, MAX_RESULTS);
    try {
      const found = await search(this.tools, words, count, job);
      if (job.cancelled) return;
      this.canLoadMore = count < MAX_RESULTS && found.length > (more ? this.results.length : count / 2);
      this.results = found;
    } catch (e) {
      if (!(e instanceof Cancelled)) this.searchError = explain(e);
    } finally {
      if (this.searchJob === job) this.searching = false;
    }
  }

  async open(id: string, autoplay: boolean, at: number | null = null) {
    this.openJob?.cancel();
    player.close();
    const job = (this.openJob = new Job());
    this.openId = id;
    this.video = null;
    this.openError = "";
    this.opening = true;
    this.clearPart();
    try {
      let v: Video | undefined = this.cache[id];
      if (!v || Date.now() - v.openedAt > STREAM_LIFE) v = await openVideo(this.tools, id, job);
      if (job.cancelled) return;
      if (!(v.duration > 0)) throw new Error("This is a live stream, so there is nothing to cut yet.");
      this.cache[id] = v;
      this.video = v;
      this.opening = false;
      player.open(v.stream, this.tools);
      const from = at !== null && at < v.duration ? at : null;
      this.part = from === null ? 0 : Math.floor(from / PART);
      await this.read(job, from, autoplay);
    } catch (e) {
      if (e instanceof Cancelled || job.cancelled) return;
      delete this.cache[id];
      this.openError = explain(e);
    } finally {
      if (this.openJob === job) this.opening = false;
    }
  }
  close() {
    this.openJob?.cancel();
    player.close();
    this.openId = "";
    this.video = null;
    this.openError = "";
    this.opening = false;
    this.clearPart();
  }
  private clearPart() {
    this.peaks = new Float32Array(0);
    this.peaksRead = 0;
    this.sounds = [];
    this.current = -1;
    this.start = this.end = 0;
    this.name = "";
    this.named = false;
    this.reading = false;
  }

  async goToPart(n: number) {
    if (!this.video || n < 0 || n >= this.parts) return;
    this.openJob?.cancel();
    player.stop();
    const job = (this.openJob = new Job());
    this.clearPart();
    this.part = n;
    try {
      await this.read(job, null, false);
    } catch (e) {
      if (!(e instanceof Cancelled) && !job.cancelled) this.openError = explain(e);
    }
  }

  /** Get a new audio link for a video, and switch the open editor to it. */
  private async renew(id: string, job?: Job): Promise<Video> {
    const fresh = await openVideo(this.tools, id, job);
    this.cache[id] = fresh;
    if (this.video?.id === id && !job?.cancelled) {
      this.video = fresh;
      player.open(fresh.stream, this.tools);
    }
    return fresh;
  }

  private async read(job: Job, at: number | null, autoplay: boolean) {
    const v = this.video!;
    const from = this.part * PART;
    const length = Math.min(PART, v.duration - from);
    if (at !== null) {
      this.setRange(at, Math.min(at + 4, v.duration));
      if (autoplay) this.play();
    }
    this.reading = true;
    let drawn = 0;
    try {
      const short = (p: Float32Array) => p.length / PEAKS_PER_SEC < length - 2;
      let partial: Float32Array | null = null;
      const get = async (link: Video) => {
        const p = await readPeaks(this.tools, link.stream, from, length, job, (p, n) => {
          if (job.cancelled || Date.now() - drawn < 120) return;
          drawn = Date.now();
          this.peaks = p;
          this.peaksRead = n;
        });
        if (!short(p)) return p;
        if (p.length > (partial?.length ?? 0)) partial = p;
        throw new ToolError("YouTube only sent part of the audio.");
      };
      let peaks: Float32Array;
      try {
        peaks = await withLink(v, () => this.renew(v.id, job), get);
      } catch (e) {
        if (!partial || job.cancelled) throw e;
        peaks = partial;
        this.say("YouTube only sent part of the audio. Open the video again to see the rest.", "warn");
      }
      if (job.cancelled) return;
      this.peaks = peaks;
      this.peaksRead = peaks.length;
      this.sounds = nameSounds(findSpans(peaks), v.chapters, from, length, v.title).map((s) => ({
        ...s,
        start: s.start + from,
        end: Math.min(s.end + from, v.duration),
      }));
      if (at === null && this.end === 0) {
        if (this.sounds.length) this.pick(0, autoplay);
        else this.setRange(from, Math.min(from + 4, from + length));
      } else this.track();
    } finally {
      if (this.openJob === job) this.reading = false;
    }
  }

  /** Choose one of the detected sounds. */
  pick(i: number, play = true) {
    const s = this.sounds[i];
    if (!s) return;
    this.current = i;
    this.start = s.start;
    this.end = s.end;
    this.name = s.name;
    this.named = false;
    if (play) this.play();
  }
  step(by: number) {
    if (!this.sounds.length) return;
    const i = this.current < 0 ? (by > 0 ? 0 : this.sounds.length - 1) : this.current + by;
    this.pick(Math.max(0, Math.min(this.sounds.length - 1, i)));
  }
  /** Set a range by hand, in seconds from the start of the video. */
  setRange(a: number, b: number) {
    const max = this.video?.duration ?? 0;
    this.start = Math.max(0, Math.min(a, b, max - 0.05));
    this.end = Math.min(max, Math.max(a, b, this.start + 0.05));
    this.track();
  }
  rename(text: string) {
    this.name = text;
    this.named = true;
  }
  /** Keep the highlighted sound and suggested name in step with the range. */
  private track() {
    let best = -1;
    let most = 0;
    this.sounds.forEach((s, i) => {
      const shared = Math.min(s.end, this.end) - Math.max(s.start, this.start);
      if (shared > most) {
        most = shared;
        best = i;
      }
    });
    this.current = best;
    if (!this.named) this.name = best >= 0 ? this.sounds[best].name : tidy(this.video?.title ?? "");
  }

  play() {
    player.play(this.start, this.end);
  }
  togglePlay() {
    if (player.playing || player.loading) player.stop();
    else if (this.video) this.play();
  }

  async importClip() {
    const v = this.video;
    if (!v || this.importing || !(this.end > this.start)) return;
    this.importing = true;
    const { start, end } = this;
    const name = this.name.trim() || tidy(v.title);
    const url = watchUrl(v.id, start);
    const save = (stream: string) =>
      saveClip(this.tools, {
        src: stream,
        start,
        end,
        name: settings.addChannel ? `${name} - ${v.channel}` : name,
        folder: settings.folder,
        source: url,
        slack: end > v.duration - 1.5 ? 1.5 : 0,
      });
    let file = "";
    try {
      file = await withLink(v, () => this.renew(v.id), (link) => save(link.stream));
    } catch (e) {
      delete this.cache[v.id];
      this.say(explain(e), "error");
      this.importing = false;
      return;
    }
    try {
      const r: any = await evalTS("snipImport", file, end - start, settings.bin.trim() || "Sound Effects", settings.place);
      if (!r.ok) this.say(`${r.message} The sound is saved in ${settings.folder}`, "error");
      else this.say(`${name}: ${r.message}`, settings.place && r.track < 0 ? "warn" : "ok");
    } catch (e) {
      console.error(e);
      this.say(`Saved, but Premiere didn't import it. The file is in ${settings.folder}`, "error");
    }
    try {
      logSource(settings.folder, { file, title: v.title, channel: v.channel, url, license: v.license });
    } catch {
      this.say("Imported, but the sources list couldn't be updated. Is it open in Excel?", "warn");
    }
    this.importing = false;
  }

  chooseFolder() {
    const r = (window as any).cep?.fs.showOpenDialogEx(false, true, "Where should SnipeTube save sounds?", settings.folder);
    if (r?.data?.length) {
      settings.folder = String(r.data[0]).replace(/^file:\/\/\/?/, "");
      saveSettings();
    }
  }
  showFolder() {
    try {
      fs.mkdirSync(settings.folder, { recursive: true });
      const win = os.platform() === "win32";
      childProcess.spawn(win ? "explorer.exe" : "open", [win ? settings.folder.replace(/\//g, "\\") : settings.folder], { detached: true, stdio: "ignore" }).unref();
    } catch (e) {
      this.say("Couldn't open the folder.", "error");
    }
  }
}

export const app = new App();

export const clock = (s: number, tenths = false) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = tenths ? (Math.floor((s % 60) * 100) / 100).toFixed(2).padStart(5, "0") : String(Math.floor(s % 60)).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};
