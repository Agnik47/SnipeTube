# Set up SnipeTube

SnipeTube is a panel for Adobe Premiere Pro. It searches YouTube, lets the user pick a few seconds of a video, and imports only that sound.

This guide is written so an AI assistant can follow it from top to bottom. People can too.

## For AI assistants: ground rules

- Tell the user what you are about to install, and wait for their yes, before steps 2 and 4.
- Never close or restart Premiere Pro yourself. The user may have unsaved work. Ask them to do it.
- Only add the SnipeTube panel. Leave other folders in Adobe's extensions folder alone.
- If a command fails, show the user the message and check "If something goes wrong" below before trying anything else.
- If you can't run commands, give the user one step at a time and wait for the result.
- Before they start using it, tell the user about the copyright note at the end.

## What is needed

| Needed | Why | Check with |
|---|---|---|
| Windows 10 or 11 | macOS has not been tested | |
| Premiere Pro 2025 (25.0) or newer | Older versions can't load the panel | Premiere: Help > About |
| Node.js 20.19+, 22.12+ or 24+ | Builds the panel, and helps yt-dlp open some videos | `node --version` |
| yt-dlp | Finds videos and their sound | `yt-dlp --version` |
| FFmpeg (8 or newer is best) | Cuts and saves the sound | `ffmpeg -version` |

## Steps

All commands are for PowerShell.

### 1. See what is already there

```powershell
node --version
yt-dlp --version
ffmpeg -version
```

"Not recognized" means that tool is missing. Skip anything that already works.

### 2. Install what is missing

```powershell
winget install --id OpenJS.NodeJS.LTS -e
```

```powershell
winget install --id yt-dlp.yt-dlp -e
```

The yt-dlp package brings FFmpeg with it. If `ffmpeg -version` still fails in a new window, run `winget install --id Gyan.FFmpeg -e`.

Close PowerShell and open a new window, so it can see the new tools.

### 3. Get SnipeTube

Put it somewhere it can stay. Premiere loads the panel from this folder, so it must not be moved or deleted later.

With Git:

```powershell
git clone https://github.com/Agnik47/SnipeTube.git "$HOME\SnipeTube"
cd "$HOME\SnipeTube"
```

Without Git: open https://github.com/Agnik47/SnipeTube, press **Code > Download ZIP**, unzip it, and open PowerShell in the folder that contains `package.json`.

### 4. Build it and add it to Premiere

```powershell
npm.cmd install
npm.cmd run setup
```

`setup` does three things, and none of them need administrator rights:

1. Builds the panel into `dist\cep`.
2. Adds a link to it in `%APPDATA%\Adobe\CEP\extensions`.
3. Turns on Adobe's `PlayerDebugMode` setting for the current user, if it is off. Premiere needs it to load panels that aren't from Adobe's store. It applies to every such panel, not only this one.

It worked if the end looks like this:

```text
SnipeTube install check
  ok    built: ...
  ok    linked: ...
  ok    unsigned panels allowed (CSXS.12 PlayerDebugMode = 1)

Ready. Restart Premiere Pro, then open Window > Extensions > SnipeTube.
```

To run the same check again without changing anything: `npm.cmd run doctor`

### 5. Open it

Ask the user to save their work, restart Premiere Pro, and open **Window > Extensions > SnipeTube**.

Then press the gear in the panel. Under **Tools**, yt-dlp, ffmpeg and Node.js should all be found.

## How to use it

1. Type a sound, such as `whoosh`, and press **Search**. Or paste a YouTube link. A link with a start time opens at that time.
2. Click a result. If the video holds several sounds, each one gets its own button.
3. Click a sound to hear it, or drag on the waveform to choose your own part. Drag the amber edges to adjust it.
4. Change the name if you like, then press **Import**.

The sound goes into a "Sound Effects" bin. With **Place at playhead** on, it also goes on the timeline, on the first audio track from A2 down that is empty at that spot.

- Turn off **Sound effects only** to search for speech, memes or anything else.
- Videos longer than 10 minutes are shown 10 minutes at a time.
- Sounds are saved in `Music\SnipeTube`. The gear lets you change that.
- `SnipeTube sources.csv` in the same folder lists the link behind every sound.

## If something goes wrong

| What you see | What to do |
|---|---|
| "running scripts is disabled on this system" | Type `npm.cmd` instead of `npm` |
| `node`, `yt-dlp` or `ffmpeg` is "not recognized" right after installing | Open a new PowerShell window. If Premiere was open, restart it too |
| `npm install` mentions vulnerabilities | This is about the packages used to build the panel, and doesn't stop it working. Don't run `npm audit fix --force`; it can break the build |
| SnipeTube isn't in Window > Extensions | Run `npm.cmd run doctor`, do what it says, then restart Premiere |
| It disappeared after the folder was moved | Run `npm.cmd run setup` in the new place, then restart Premiere |
| The panel says it needs yt-dlp and ffmpeg | Do step 2, then press the gear and **Check again** |
| Videos stop opening | YouTube changed something. Update yt-dlp: `winget upgrade --id yt-dlp.yt-dlp -e` |
| "YouTube is limiting requests right now" | Wait a while. Signing in is not needed and not supported |

Still stuck? Open an issue at https://github.com/Agnik47/SnipeTube/issues with the output of `npm.cmd run doctor`.

## Update it

If you used Git, run `git pull` in the folder. If you used the ZIP, download it again and unzip it over the old folder. Then:

```powershell
npm.cmd install
npm.cmd run setup
```

## Remove it

```powershell
npm.cmd run uninstall-panel
```

Then delete the SnipeTube folder. Your saved sounds stay where they are.

`PlayerDebugMode` stays on, because other panels may rely on it. If you have no others, turn it off with `reg delete HKCU\Software\Adobe\CSXS.12 /v PlayerDebugMode`.

## Copyright

Most music and clips on YouTube belong to someone. Using them in a published video, above all a commercial one, can lead to a copyright claim or a strike. YouTube's terms don't allow downloading unless YouTube or the owner says you can. Use sounds you made, have permission for, or that have a licence allowing it. What you download and publish is your responsibility.

## For developers

| Command | What it does |
|---|---|
| `npm run build` | Build into `dist\cep`. Then choose **Refresh** in the panel's menu |
| `npm test` | Run the tests (they need yt-dlp's FFmpeg on your PATH) |
| `npm run check` | Check the types |
| `npm run doctor` | Check the installation |
