<script lang="ts">
  import { onMount } from "svelte";
  import "../index.scss";
  import { app, saveSettings, settings } from "../lib/app.svelte";
  import { csi, evalTS } from "../lib/utils/bolt";
  import Editor from "./Editor.svelte";
  import Icon from "./Icon.svelte";
  import Logo from "./Logo.svelte";
  import Results from "./Results.svelte";
  import Settings from "./Settings.svelte";
  import Welcome from "./Welcome.svelte";

  let showSettings = $state(false);
  let hostReady = $state(true);
  let box: HTMLInputElement;

  const typing = (t: EventTarget | null) => t instanceof HTMLInputElement && t.type !== "checkbox" && t.type !== "range";

  function keys(e: KeyboardEvent) {
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey || showSettings) return;
    const onButton = (e.target as HTMLElement).closest?.("button, input");
    if (e.code === "Space" && !onButton) app.togglePlay();
    else if (e.key === "ArrowLeft" && !onButton) app.step(-1);
    else if (e.key === "ArrowRight" && !onButton) app.step(1);
    else return;
    e.preventDefault();
  }
  // Clicking a button shouldn't take keyboard focus: Space must keep meaning "play".
  function press(e: MouseEvent) {
    if (typing(e.target)) return;
    if (typing(document.activeElement)) (document.activeElement as HTMLElement).blur();
    if ((e.target as HTMLElement).closest("button")) e.preventDefault();
  }
  function submit(e: Event) {
    e.preventDefault();
    showSettings = false;
    box.blur();
    app.submit();
  }

  function home() {
    showSettings = false;
    app.home();
    box.focus();
  }

  onMount(() => {
    app.init();
    box.focus();
    if (typeof window.cep !== "undefined") {
      // Without this Premiere takes Space and the arrows for its own timeline.
      csi.registerKeyEventsInterest(JSON.stringify([32, 37, 39].map((keyCode) => ({ keyCode }))));
      evalTS("snipPing")
        .then((r) => (hostReady = r === "ok"))
        .catch(() => (hostReady = false));
    }
  });
</script>

<svelte:window onkeydown={keys} onmousedown={press} />

<div class="app">
  <form onsubmit={submit}>
    <button class="home" type="button" title="SnipeTube start page" aria-label="Start page" onclick={home}><Logo /></button>
    <input
      class="field"
      bind:this={box}
      bind:value={app.query}
      placeholder="Search YouTube or paste a link"
      aria-label="Search YouTube or paste a link"
      spellcheck="false"
    />
    <button class="btn" type="submit" disabled={!app.ready || !app.query.trim()}>Search</button>
    <label class="only" title="Adds “sound effect” to your search"><input type="checkbox" bind:checked={settings.sfx} onchange={saveSettings} /> Sound effects only</label>
    <button class="icon" type="button" class:on={showSettings} title="Settings" aria-pressed={showSettings} onclick={() => (showSettings = !showSettings)}>
      <Icon name="gear" />
    </button>
  </form>

  {#if !hostReady}
    <div class="banner">SnipeTube can't talk to Premiere. Open the panel's menu and choose Refresh.</div>
  {/if}
  {#if !app.ready && !showSettings}
    <div class="banner">SnipeTube needs yt-dlp and ffmpeg. <button class="btn" onclick={() => (showSettings = true)}>See what's missing</button></div>
  {/if}

  {#if showSettings}
    <Settings />
  {:else}
    {#if app.searched}
      <Results />
    {:else if !app.openId}
      <Welcome onpick={(text) => ((app.query = text), app.submit())} />
    {/if}
    {#if app.openId}<Editor />{/if}
  {/if}

  {#if app.toast}
    {#key app.toast.id}
      <div class="toast {app.toast.kind}" role="status">{app.toast.text}</div>
    {/key}
  {/if}
</div>

<style>
  .app {
    display: flex;
    flex-direction: column;
    gap: 8px;
    height: 100vh;
    box-sizing: border-box;
    padding: 8px;
    overflow-y: auto; /* last resort for a panel only a few rows high */
  }
  form {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .home {
    flex: none;
    width: 26px;
    height: 26px;
    padding: 2px;
    background: transparent;
    border: 0;
    border-radius: 4px;
  }
  .home:hover {
    background: var(--surface-2);
  }
  form .field {
    flex: 1 1 120px;
  }
  .on {
    color: var(--cut);
  }
  .only {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 4px;
    white-space: nowrap;
    color: var(--text-dim);
  }
  @media (max-width: 479px) {
    .only {
      order: 1;
      flex-basis: 100%;
      margin: 2px 0 0;
    }
  }
  .only input {
    margin: 0;
    accent-color: var(--text-dim);
  }
  .banner {
    flex: none;
    padding: 6px 8px;
    border-radius: 4px;
    background: var(--surface);
    color: var(--danger);
  }
  .toast {
    position: fixed;
    left: 8px;
    right: 8px;
    top: 46px;
    padding: 8px 12px;
    border-radius: 4px;
    line-height: 1.4;
    background: var(--surface-2);
    border: 1px solid var(--border);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
    pointer-events: none;
    animation: drop 0.16s ease-out;
  }
  .toast.warn {
    border-color: var(--cut);
  }
  .toast.error {
    border-color: var(--danger);
  }
  @keyframes drop {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
  }
</style>
