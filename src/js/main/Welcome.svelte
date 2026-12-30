<script lang="ts">
  import { settings } from "../lib/app.svelte";
  import Snipe from "./Snipe.svelte";

  let { onpick }: { onpick: (text: string) => void } = $props();
  const IDEAS = ["whoosh", "riser", "vine boom", "camera shutter", "record scratch"];
  const recent = $derived(settings.recent.filter((r) => typeof r === "string").slice(0, 6));
</script>

<div class="welcome">
  <div class="art"><Snipe /></div>
  <h1>Take just the part you need</h1>
  <p>Search YouTube or paste a link, then pick the few seconds you want.</p>
  <div class="picks">
    <span>{recent.length ? "Recent" : "Try"}</span>
    {#each recent.length ? recent : IDEAS as text}
      <button class="btn" title={text} onclick={() => onpick(text)}>{text}</button>
    {/each}
  </div>
</div>

<style>
  .welcome {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    overflow: hidden;
  }
  .art {
    flex: 0 1 150px;
    min-height: 0;
    width: 100%;
    max-width: 320px;
    margin-bottom: 16px;
  }
  h1 {
    flex: none;
    margin: 0;
    font-size: 16px;
    font-weight: 600;
  }
  p {
    flex: none;
    margin: 4px 0 14px;
    line-height: 1.5;
    color: var(--text-dim);
  }
  .picks {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px;
    max-width: 460px;
  }
  .picks span {
    margin-right: 2px;
    color: var(--text-dim);
  }
  .picks .btn {
    max-width: 170px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Short panels keep the words and drop the picture. */
  @media (max-height: 230px) {
    .art {
      display: none;
    }
  }
</style>
