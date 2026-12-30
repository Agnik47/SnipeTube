<script lang="ts">
  import { app, clock } from "../lib/app.svelte";
  import Icon from "./Icon.svelte";

  const views = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : `${n}`) + " views";
</script>

<div class="list" class:behind={app.openId}>
  {#if app.searchError}
    <p class="note error">{app.searchError}</p>
  {:else if app.searching && !app.results.length}
    <p class="note">Searching for “{app.searched}”…</p>
  {:else if app.searched && !app.results.length}
    <p class="note">Nothing found for “{app.searched}”. Try fewer words, or turn off “Sound effects only”.</p>
  {/if}

  {#each app.results as r (r.id)}
    <div class="row" class:open={r.id === app.openId}>
      <button class="main" onclick={() => app.open(r.id, true)} title={r.title}>
        <span class="thumb">
          <img src={`https://i.ytimg.com/vi/${r.id}/default.jpg`} alt="" loading="lazy" />
          <span class="play"><Icon name="play" /></span>
        </span>
        <span class="text">
          <span class="title">{r.title}</span>
          <span class="sub">{r.channel}{r.views ? ` · ${views(r.views)}` : ""}</span>
        </span>
        <span class="time">{clock(r.duration)}</span>
      </button>
    </div>
  {/each}

  {#if app.canLoadMore}
    <button class="btn more" disabled={app.searching} onclick={() => app.loadMore()}>
      {app.searching ? "Loading…" : "Show more"}
    </button>
  {/if}
</div>

<style>
  .list {
    flex: 1 1 0;
    min-height: 42px; /* one result */
    overflow-y: auto;
  }
  /* Too short for both: the open sound matters more than the list behind it. */
  @media (max-height: 300px) {
    .list.behind {
      display: none;
    }
  }
  .note {
    margin: 0;
    padding: 28px 16px;
    text-align: center;
    line-height: 1.6;
    color: var(--text-dim);
  }
  .note.error {
    color: var(--danger);
  }
  .main {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 4px 6px;
    text-align: left;
    background: transparent;
    border: 0;
    border-radius: 4px;
  }
  .main:hover {
    background: var(--surface);
  }
  .open .main {
    background: var(--surface-2);
  }
  .thumb {
    position: relative;
    flex: none;
    width: 60px;
    height: 34px;
    border-radius: 3px;
    overflow: hidden;
    background: var(--well);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .play {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.5);
    color: #fff;
    opacity: 0;
  }
  .play :global(svg) {
    width: 14px;
    fill: currentColor;
  }
  .main:hover .play,
  .main:focus-visible .play {
    opacity: 1;
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  .title,
  .sub {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .sub {
    margin-top: 2px;
    font-size: 11px;
    color: var(--text-dim);
  }
  .time {
    flex: none;
    color: var(--text-dim);
    font-variant-numeric: tabular-nums;
  }
  .more {
    display: block;
    margin: 8px auto;
  }
</style>
