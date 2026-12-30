import { rangeAsWav } from "./engine/clip";
import { Cancelled, Job } from "./engine/run";
import type { Tools } from "./engine/tools";

/**
 * Plays a range of the current video. It streams straight from YouTube, and if
 * the panel can't play the stream it lets ffmpeg convert just that range.
 */
class Player {
  playing = $state(false);
  loading = $state(false);
  time = $state(0);
  loop = $state(false);
  volume = $state(1);

  private audio = new Audio();
  private clip = new Audio();
  private src = "";
  private tools: Tools | null = null;
  private broken = false;
  private range = { start: 0, end: 0 };
  private using: "stream" | "clip" = "stream";
  private clipUrl = "";
  private clipKey = "";
  private job: Job | null = null;
  private turn = 0;

  constructor() {
    this.audio.preload = "auto";
    this.audio.addEventListener("error", () => {
      if (!this.src) return;
      this.broken = true;
      if (this.playing || this.loading) this.playClip(++this.turn);
    });
  }

  open(src: string, tools: Tools) {
    this.close();
    this.src = src;
    this.tools = tools;
    this.broken = false;
    this.audio.src = src;
  }
  close() {
    this.stop();
    this.src = "";
    this.audio.removeAttribute("src");
    this.audio.load();
    this.clipKey = "";
  }

  play(start: number, end: number) {
    if (!this.src || end <= start) return;
    this.stop();
    this.range = { start, end };
    this.time = start;
    this.loading = true;
    const turn = ++this.turn;
    if (this.broken) return void this.playClip(turn);
    this.using = "stream";
    this.audio.volume = this.volume;
    this.audio.currentTime = start;
    this.audio
      .play()
      .then(() => this.started(turn))
      .catch((e) => {
        if (turn === this.turn && e?.name !== "AbortError" && !this.broken) {
          this.broken = true;
          this.playClip(turn);
        }
      });
  }

  private async playClip(turn: number) {
    if (!this.tools) return;
    const { start, end } = this.range;
    this.using = "clip";
    this.loading = true;
    this.playing = false;
    const key = `${this.src}|${start}|${end}`;
    try {
      if (key !== this.clipKey) {
        this.job = new Job();
        const wav = await rangeAsWav(this.tools, this.src, start, end, this.job);
        if (turn !== this.turn) return;
        if (this.clipUrl) URL.revokeObjectURL(this.clipUrl);
        this.clipUrl = URL.createObjectURL(new Blob([wav as BlobPart], { type: "audio/wav" }));
        this.clipKey = key;
        this.clip.src = this.clipUrl;
      }
      this.clip.volume = this.volume;
      this.clip.currentTime = 0;
      await this.clip.play();
      this.started(turn);
    } catch (e) {
      if (turn !== this.turn || e instanceof Cancelled) return;
      this.loading = false;
      this.onerror?.(e);
    }
  }
  onerror: ((e: unknown) => void) | null = null;

  private started(turn: number) {
    if (turn !== this.turn) return;
    this.loading = false;
    this.playing = true;
    const tick = () => {
      if (turn !== this.turn || !this.playing) return;
      const el = this.using === "stream" ? this.audio : this.clip;
      this.time = this.using === "stream" ? el.currentTime : this.range.start + el.currentTime;
      if (this.time >= this.range.end - 0.005 || el.ended) {
        if (this.loop) return this.play(this.range.start, this.range.end);
        this.stop();
        this.time = this.range.start;
        return;
      }
      requestAnimationFrame(tick);
    };
    tick();
  }

  stop() {
    this.turn++;
    this.job?.cancel();
    this.job = null;
    this.audio.pause();
    this.clip.pause();
    this.playing = false;
    this.loading = false;
  }
  setVolume(v: number) {
    this.volume = v;
    this.audio.volume = v;
    this.clip.volume = v;
  }
}

export const player = new Player();
