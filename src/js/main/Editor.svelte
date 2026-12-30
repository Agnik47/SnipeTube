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
  const cc = $derived(/creative commons/i.test(app.video?.license ?? ""));

  $effect(() => {
    const el = chips?.children[app.current] as HTMLElement | undefined;
    if (!chips || !el) return;
    const top = el.offsetTop - chips.offsetTop;
    if (top < chips.scrollTop || top + el.offsetHeight > chips.scrollTop + chips.clientHeight) chips.scrollTop = top - 4;
  });
</script>

<section>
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
          <button class:current={i === app.current} title={`${(s.end - s.start).toFixed(2)} s`} onclick={() => app.pick(i)}>{s.name}</button>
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
        <span title="SoundSnip can't tell whether a video's owner allows reuse. Check before publishing.">
          {cc ? "Creative Commons: credit the creator" : "No reuse licence stated"}
        </span>
      {/if}
    </div>
  {/if}
</section>

<style>
  section {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-top: 8px;
    border-top: 1px solid var(--border);
  }
  .head,
  .bar,
  .save,
  .foot,
  .parts {
    display: flex;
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
    flex-wrap: wrap;
    gap: 4px;
    max-height: 78px;
    overflow-y: auto;
  }
  .chips button {
    max-width: 180px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 2px 8px;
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
