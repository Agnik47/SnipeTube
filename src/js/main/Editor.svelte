<script lang="ts">
  import { app, clock, saveSettings, settings } from "../lib/app.svelte";
  import { watchUrl } from "../lib/engine/youtube";
  import { player } from "../lib/player.svelte";
  import { openLinkInBrowser } from "../lib/utils/bolt";
  import Icon from "./Icon.svelte";
  import Waveform from "./Waveform.svelte";

  let wave: Waveform | undefined = $state();
  let chips: HTMLDivElement | undefined = $state();

  const length = $derived(Math.max(0, app.end - app.start));
  const known = $derived(app.results.find((r) => r.id === app.openId));
  // When every sound is named after the video, the numbers alone tell them apart.
  const numbersOnly = $derived(app.sounds.length > 1 && app.sounds.every((s) => s.n && s.base === app.sounds[0].base));
  const cc = $derived(/creative commons/i.test(app.video?.license ?? ""));

  $effect(() => {
    const el = chips?.children[app.current] as HTMLElement | undefined;
    if (!chips || !el) return;
    const top = el.offsetTop - chips.offsetTop;
    if (top < chips.scrollTop || top + el.offsetHeight > chips.scrollTop + chips.clientHeight) chips.scrollTop = top - 4;
  });
</script>

<section class:alone={!app.searched}>
  <div class="head">
    <div class="title" title={app.video?.title ?? known?.title}>{app.video?.title ?? known?.title ?? "Opening video…"}</div>
    {#if app.video}
      <button class="icon" title="Open on YouTube" onclick={() => openLinkInBrowser(watchUrl(app.openId, app.start))}><Icon name="link" /></button>
    {/if}
    <button class="icon" title="Close" onclick={() => app.close()}><Icon name="close" /></button>
  </div>

  {#if app.openError}
    <p class="error">{app.openError} <button class="btn" onclick={() => app.open(app.openId, false)}>Try again</button></p>
  {:else}
    <Waveform bind:this={wave} />

    <div class="bar">
      <button class="icon" title="Previous sound (←)" disabled={!app.sounds.length} onclick={() => app.step(-1)}><Icon name="prev" /></button>
      <button class="icon big" title="Play or stop (Space)" disabled={!app.video || !length} onclick={() => app.togglePlay()}>
        <Icon name={player.playing || player.loading ? "stop" : "play"} />
      </button>
      <button class="icon" title="Next sound (→)" disabled={!app.sounds.length} onclick={() => app.step(1)}><Icon name="next" /></button>
      <button class="icon" class:on={player.loop} title="Loop" aria-pressed={player.loop} onclick={() => (player.loop = !player.loop)}><Icon name="loop" /></button>
      <span class="status">
        {#if app.opening}Opening…
        {:else if app.reading}Reading audio…
        {:else if length}<b>{length.toFixed(2)} s</b> from {clock(app.start, true)}
        {/if}
      </span>
      <button class="icon" title="Zoom out (scroll down)" disabled={!app.video} onclick={() => wave?.zoom(2)}>−</button>
      <button class="icon" title="Zoom in (scroll up)" disabled={!app.video} onclick={() => wave?.zoom(0.5)}>+</button>
      <input
        class="vol"
        type="range"
        min="0"
        max="1"
        step="0.05"
        title="Preview volume"
        aria-label="Preview volume"
        bind:value={settings.volume}
        oninput={() => player.setVolume(settings.volume)}
        onchange={saveSettings}
      />
    </div>

    {#if app.parts > 1}
      <div class="parts">
        <button class="btn" disabled={app.part === 0} onclick={() => app.goToPart(app.part - 1)}>Earlier</button>
        <span>Showing {clock(app.partStart)} to {clock(app.partStart + app.partLength)} of {clock(app.video?.duration ?? 0)}</span>
        <button class="btn" disabled={app.part >= app.parts - 1} onclick={() => app.goToPart(app.part + 1)}>Later</button>
      </div>
    {/if}

    {#if app.sounds.length > 1}
      <div class="chips" bind:this={chips}>
        {#each app.sounds as s, i}
          <button
            class:current={i === app.current}
            class:number={numbersOnly}
            title={`${s.name} (${(s.end - s.start).toFixed(2)} s)`}
            aria-label={s.name}
            onclick={() => app.pick(i)}
          >
            {#if !numbersOnly}<span>{s.base}</span>{/if}{#if s.n}<b>{s.n}</b>{/if}
          </button>
        {/each}
      </div>
    {/if}

    <div class="save">
      <input
        class="field"
        placeholder="Name"
        aria-label="Sound name"
        value={app.name}
        disabled={!app.video}
        oninput={(e) => app.rename(e.currentTarget.value)}
        onkeydown={(e) => e.key === "Enter" && app.importClip()}
      />
      <button class="btn import" disabled={!app.video || !length || app.importing} onclick={() => app.importClip()}>
        {app.importing ? "Importing…" : "Import"}
      </button>
    </div>
    <div class="foot">
      <label><input type="checkbox" bind:checked={settings.place} onchange={saveSettings} /> Place at playhead</label>
      {#if app.video}
        <span title="SnipeTube can't tell whether a video's owner allows reuse. Check before publishing.">
          {cc ? "Creative Commons: credit the creator" : "No reuse licence stated"}
        </span>
      {/if}
    </div>
  {/if}
</section>

<style>
  /* In a small panel the waveform and the list of sounds give up height; the
     buttons and the Import row never do, so they can't be pushed out of view. */
  section {
    flex: 0 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-top: 8px;
    border-top: 1px solid var(--border);
  }
  /* Opened from a link, with no results above: the waveform takes the room. */
  .alone {
    flex: 1 1 auto;
    border-top: 0;
    padding-top: 0;
  }
  .alone :global(.wave) {
    flex-grow: 1;
    max-height: 320px;
  }
  .head,
  .bar,
  .save,
  .foot,
  .parts {
    display: flex;
    flex: none;
    align-items: center;
    gap: 4px;
  }
  .title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }
  .big {
    background: var(--surface-2);
  }
  .on {
    color: var(--cut);
  }
  .status {
    flex: 1;
    min-width: 0;
    padding-left: 4px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--text-dim);
    font-variant-numeric: tabular-nums;
  }
  .status b {
    color: var(--cut);
    font-weight: 600;
  }
  .vol {
    width: 64px;
    flex: 0 1 64px;
    min-width: 30px;
    accent-color: var(--text-dim);
  }
  .parts {
    justify-content: space-between;
    color: var(--text-dim);
  }
  .chips {
    display: flex;
    flex: 0 2 auto;
    flex-wrap: wrap;
    gap: 4px;
    min-height: 24px;
    max-height: 80px;
    overflow-y: auto;
  }
  .chips button {
    display: flex;
    gap: 4px;
    box-sizing: border-box;
    height: 24px;
    max-width: 180px;
    align-items: center;
    white-space: nowrap;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 0 8px;
  }
  .chips span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .chips b {
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }
  .chips .number {
    min-width: 30px;
    justify-content: center;
  }
  .chips button:hover {
    border-color: var(--text-dim);
  }
  .chips .current {
    border-color: var(--cut);
    color: var(--cut);
  }
  .save .field {
    flex: 1;
  }
  .import {
    background: var(--cut);
    border-color: var(--cut);
    color: var(--on-cut);
    font-weight: 600;
    padding: 5px 16px;
  }
  .foot {
    justify-content: space-between;
    flex-wrap: wrap;
    color: var(--text-dim);
    font-size: 11px;
  }
  .foot label {
    display: flex;
    align-items: center;
    gap: 5px;
    color: var(--text);
  }
  .foot input {
    margin: 0;
    accent-color: var(--cut);
  }
  .error {
    margin: 0;
    padding: 12px 0;
    line-height: 1.6;
    color: var(--danger);
  }
</style>
