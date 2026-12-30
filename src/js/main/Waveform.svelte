<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { app, clock } from "../lib/app.svelte";
  import { PEAKS_PER_SEC } from "../lib/engine/wave";
  import { player } from "../lib/player.svelte";

  let canvas: HTMLCanvasElement;
  let width = $state(300);
  let height = $state(110);
  let hover = $state(-1);
  const RULER = 14;

  // The visible stretch, in seconds of the video.
  let from = $state(0);
  let to = $state(1);
  const lo = $derived(app.partStart);
  const hi = $derived(app.partStart + app.partLength);
  $effect(() => {
    from = lo;
    to = Math.max(hi, lo + 0.1);
    // A link with a start time picks a few seconds of what may be a long video: zoom in on them.
    const { start, end } = untrack(() => ({ start: app.start, end: app.end }));
    if (end > start && end - start < (hi - lo) / 10) view((start + end) / 2 - 20, 40);
  });

  const x = (t: number) => ((t - from) / (to - from)) * width;
  const time = (px: number) => from + (px / width) * (to - from);

  function view(a: number, span: number) {
    span = Math.min(hi - lo, Math.max(0.4, span));
    a = Math.max(lo, Math.min(hi - span, a));
    from = a;
    to = a + span;
  }
  export function zoom(factor: number, at = (app.start + app.end) / 2) {
    const span = (to - from) * factor;
    const keep = at >= from && at <= to ? (at - from) / (to - from) : 0.5;
    view(at - Math.min(hi - lo, Math.max(0.4, span)) * keep, span);
  }

  // Bring the chosen sound into view when stepping through while zoomed in.
  $effect(() => {
    const { start, end } = app;
    if (dragging || end <= start) return;
    if (start < from || end > to) view((start + end) / 2 - (to - from) / 2, Math.max(to - from, (end - start) * 1.3));
  });

  const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  $effect(() => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const g = canvas.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, height);
    const { peaks, peaksRead, start, end, sounds, current } = app;
    const dim = css("--text-dim");
    const cut = css("--cut");
    const mid = RULER + (height - RULER) / 2;
    const half = (height - RULER) / 2 - 4;

    // Detected sounds
    sounds.forEach((s, i) => {
      if (s.end < from || s.start > to || i === current) return;
      g.fillStyle = i === hover ? css("--surface-2") : css("--surface");
      g.fillRect(x(s.start) + 0.5, RULER, Math.max(1, x(s.end) - x(s.start) - 1), height - RULER);
    });

    const a = x(start);
    const b = x(end);
    if (end > start) {
      g.fillStyle = css("--cut-soft");
      g.fillRect(a, RULER, b - a, height - RULER);
    }

    // Waveform. The square root keeps quiet sounds visible.
    let top = 0.05;
    for (let i = 0; i < peaksRead; i++) if (peaks[i] > top) top = peaks[i];
    for (let px = 0; px < width; px++) {
      const i0 = Math.floor((time(px) - lo) * PEAKS_PER_SEC);
      const i1 = Math.max(i0 + 1, Math.floor((time(px + 1) - lo) * PEAKS_PER_SEC));
      if (i0 >= peaksRead) break;
      let m = 0;
      for (let i = Math.max(0, i0); i < i1 && i < peaksRead; i++) if (peaks[i] > m) m = peaks[i];
      const h = Math.max(0.5, Math.sqrt(m / top) * half);
      g.fillStyle = px >= a && px < b ? cut : dim;
      g.fillRect(px, mid - h, 1, h * 2);
    }

    // Ruler
    const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120];
    const step = steps.find((s) => (s / (to - from)) * width >= 56) ?? 300;
    g.fillStyle = dim;
    g.font = "10px 'Segoe UI', sans-serif";
    for (let t = Math.ceil(from / step) * step; t < to; t += step) {
      g.fillRect(x(t), RULER - 3, 1, 3);
      const label = step < 1 ? clock(t, true) : clock(t);
      if (x(t) + 34 < width) g.fillText(label, x(t) + 3, 10);
    }

    // Cut handles
    if (end > start) {
      g.fillStyle = cut;
      for (const [px, dir] of [[a, 1], [b, -1]]) {
        g.fillRect(px - (dir < 0 ? 2 : 0), RULER, 2, height - RULER);
        g.beginPath();
        g.moveTo(px, RULER);
        g.lineTo(px + 8 * dir, RULER);
        g.lineTo(px, RULER + 8);
        g.fill();
      }
    }
    if (player.playing) {
      g.fillStyle = css("--text");
      g.fillRect(x(player.time), RULER, 1, height - RULER);
    }
  });

  // --- mouse ---------------------------------------------------------------
  type Drag = { kind: "start" | "end" | "new"; from: number; moved: boolean };
  let dragging: Drag | null = $state.raw(null);
  const at = (e: PointerEvent | WheelEvent) => e.clientX - canvas.getBoundingClientRect().left;
  const near = (px: number): "start" | "end" | null => {
    if (app.end <= app.start) return null;
    const da = Math.abs(px - x(app.start));
    const db = Math.abs(px - x(app.end));
    if (Math.min(da, db) > 6) return null;
    if (da === db) return px < x(app.start) ? "start" : "end";
    return da < db ? "start" : "end";
  };
  const soundAt = (t: number) => app.sounds.findIndex((s) => t >= s.start && t <= s.end);

  function down(e: PointerEvent) {
    if (e.button !== 0 || !app.video) return;
    canvas.setPointerCapture(e.pointerId);
    const px = at(e);
    dragging = { kind: near(px) ?? "new", from: time(px), moved: false };
  }
  function move(e: PointerEvent) {
    const px = Math.max(0, Math.min(width, at(e)));
    const t = time(px);
    if (!dragging) {
      hover = soundAt(t);
      canvas.style.cursor = near(px) ? "ew-resize" : "pointer";
      return;
    }
    if (!dragging.moved && Math.abs(px - x(dragging.from)) < 3) return;
    if (!dragging.moved) player.stop();
    dragging.moved = true;
    const clamped = Math.max(lo, Math.min(hi, t));
    if (dragging.kind === "start") app.setRange(Math.min(clamped, app.end - 0.05), app.end);
    else if (dragging.kind === "end") app.setRange(app.start, Math.max(clamped, app.start + 0.05));
    else app.setRange(dragging.from, clamped);
  }
  function up() {
    const d = dragging;
    dragging = null;
    if (!d) return;
    if (d.moved) app.play();
    else if (d.kind === "new") {
      const i = soundAt(d.from);
      if (i >= 0) app.pick(i);
      else player.play(d.from, hi);
    }
  }
  function wheel(e: WheelEvent) {
    if (!app.video) return;
    e.preventDefault();
    const span = to - from;
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) view(from + ((e.deltaX || e.deltaY) / 500) * span, span);
    else zoom(e.deltaY > 0 ? 1.25 : 0.8, time(at(e)));
  }

  onMount(() => {
    const size = () => {
      width = Math.max(50, canvas.clientWidth);
      height = Math.max(30, canvas.clientHeight);
    };
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    canvas.addEventListener("wheel", wheel, { passive: false });
    size();
    return () => ro.disconnect();
  });
</script>

<div class="wave">
<canvas
  bind:this={canvas}
  onpointerdown={down}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={() => (dragging = null)}
  onpointerleave={() => (hover = -1)}
  aria-label="Waveform. Click a sound to hear it, or drag to choose a range."
></canvas>
</div>

<style>
  div {
    position: relative;
    flex: 0 1 116px;
    min-height: 44px;
  }
  canvas {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: var(--well);
    border-radius: 4px;
    touch-action: none;
  }
</style>
