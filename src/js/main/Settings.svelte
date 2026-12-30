<script lang="ts">
  import { app, saveSettings, settings } from "../lib/app.svelte";
  import { version } from "../../shared/shared";
  import Logo from "./Logo.svelte";

  const update = $derived(
    /[\\/]WinGet[\\/]/i.test(app.tools.ytdlp) ? "winget upgrade --id yt-dlp.yt-dlp -e" : 'python -m pip install -U "yt-dlp[default]"',
  );
  // yt-dlp versions are dates, and old ones stop working when YouTube changes.
  const age = $derived.by(() => {
    const m = /^(\d{4})\.(\d{2})\.(\d{2})/.exec(app.toolVersion);
    return m ? Math.floor((Date.now() - Date.UTC(+m[1], +m[2] - 1, +m[3])) / 86400000) : 0;
  });
  function copy() {
    const t = document.createElement("textarea");
    t.value = update;
    document.body.appendChild(t);
    t.select();
    document.execCommand("copy");
    t.remove();
    app.say("Copied. Paste it into a terminal and press Enter.");
  }
</script>

<div class="settings">
  <div class="group">
    <h2>Saved sounds</h2>
    <div class="path" title={settings.folder}>{settings.folder}</div>
    <div class="line">
      <button class="btn" onclick={() => app.chooseFolder()}>Change folder</button>
      <button class="btn" onclick={() => app.showFolder()}>Open folder</button>
    </div>
    <label class="check"><input type="checkbox" bind:checked={settings.addChannel} onchange={saveSettings} /> Add the channel's name to the file name</label>
    <p>“SnipeTube sources.csv” in this folder lists the link behind every sound.</p>
  </div>

  <div class="group">
    <h2>Premiere bin</h2>
    <input class="field" aria-label="Premiere bin name" bind:value={settings.bin} onchange={saveSettings} />
    <p>Created if your project doesn't have it.</p>
  </div>

  <div class="group">
    <h2>Tools</h2>
    <dl>
      <dt>yt-dlp</dt>
      <dd class:missing={!app.tools.ytdlp}>{app.tools.ytdlp ? app.toolVersion || "Found" : "Not found"}</dd>
      <dt>ffmpeg</dt>
      <dd class:missing={!app.tools.ffmpeg}>{app.tools.ffmpeg ? "Found" : "Not found"}</dd>
      <dt>Node.js</dt>
      <dd>{app.tools.node ? "Found" : "Not found (some videos may not open)"}</dd>
    </dl>
    <p>
      {age > 45 ? `yt-dlp is ${age} days old. ` : ""}If videos stop opening, update yt-dlp:
      <code>{update}</code>
    </p>
    <div class="line">
      <button class="btn" onclick={copy}>Copy command</button>
      <button class="btn" onclick={() => app.checkTools()}>Check again</button>
    </div>
  </div>

  <div class="about"><span><Logo /></span> SnipeTube {version}</div>
</div>

<style>
  .settings {
    flex: 1;
    overflow-y: auto;
    padding: 4px 2px;
  }
  .group {
    max-width: 460px;
    margin-bottom: 20px;
  }
  .about {
    display: flex;
    align-items: center;
    gap: 7px;
    color: var(--text-dim);
  }
  .about span {
    width: 18px;
    height: 18px;
  }
  h2 {
    margin: 0 0 6px;
    font-size: 12px;
    font-weight: 600;
  }
  p {
    margin: 6px 0;
    color: var(--text-dim);
    line-height: 1.5;
  }
  .path {
    padding: 5px 8px;
    background: var(--well);
    border-radius: 4px;
    word-break: break-all;
    user-select: text;
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 8px 0;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .check input {
    margin: 0;
    accent-color: var(--cut);
  }
  .field {
    width: 100%;
  }
  dl {
    display: grid;
    grid-template-columns: 70px 1fr;
    gap: 3px;
    margin: 0;
  }
  dd {
    margin: 0;
    color: var(--text-dim);
  }
  .missing {
    color: var(--danger);
  }
  code {
    display: block;
    margin-top: 4px;
    padding: 5px 8px;
    background: var(--well);
    border-radius: 4px;
    color: var(--text);
    user-select: text;
  }
</style>
