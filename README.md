<h1 align="center">
  <img src="assets/logo/icon.svg" width="120" alt=""><br>
  SnipeTube
</h1>

<p align="center">
  <b>Find a sound on YouTube, pick a few seconds, drop it into Premiere Pro.</b><br>
  A free, open source panel for video editors.
</p>

<p align="center">
  <a href="#how-it-works">How it works</a> ·
  <a href="#when-its-handy">When it's handy</a> ·
  <a href="#install-it">Install it</a> ·
  <a href="#check-the-rights-first">Check the rights</a> ·
  <a href="#join-in">Join in</a>
</p>

![A snipe, a small bird with a long beak, pulling one amber clip out of a timeline. Text: Take just the part you need. Not the whole video.](assets/readme/hero.png)

<!-- DEMO VIDEO: when the screen recording is ready, drag it into this file on GitHub's website and it will play here. -->

You need one whoosh. So you leave Premiere, find a video, download all ten minutes of it, import it, cut out three seconds and throw the rest away. Then you do it again for the next sound.

SnipeTube keeps all of that inside one Premiere panel.

![The long way: find the video, download it all, import it, cut 3 seconds, delete the rest. With SnipeTube: search, pick, import.](assets/readme/compare.png)

## How it works

<table>
  <tr>
    <td align="center" width="25%"><img src="assets/mascot/snipe-search.svg" width="200" alt="The snipe holding a magnifying glass"></td>
    <td align="center" width="25%"><img src="assets/mascot/snipe-listen.svg" width="200" alt="The snipe wearing headphones"></td>
    <td align="center" width="25%"><img src="assets/mascot/snipe-cut.svg" width="200" alt="The snipe pointing at part of a timeline"></td>
    <td align="center" width="25%"><img src="assets/mascot/snipe-deliver.svg" width="200" alt="The snipe flying off with a clip"></td>
  </tr>
  <tr>
    <td align="center" valign="top"><b>1. Search</b><br>Type a sound, or paste a YouTube link.</td>
    <td align="center" valign="top"><b>2. Listen</b><br>Sound packs are split into separate sounds. Click one to hear it.</td>
    <td align="center" valign="top"><b>3. Pick</b><br>Keep that sound, or drag over the exact part you want.</td>
    <td align="center" valign="top"><b>4. Import</b><br>It lands on your timeline at the playhead, already named.</td>
  </tr>
</table>

<p align="center">
  <img src="assets/panel/pick.png" width="640" alt="The SnipeTube panel. A sound pack is open, split into eight named sounds, with Deep whoosh selected in amber on the waveform."><br>
  <sub>The real panel, showing demo sounds.</sub>
</p>

- **Only your selection is saved.** The panel plays the sound from YouTube so you can choose, then saves just the seconds you picked.
- **Your edit is safe.** Sounds go on an audio track that is empty at that spot, so existing clips are never overwritten.
- **Your project stays tidy.** Every sound goes into a "Sound Effects" bin with a proper name.
- **You can always find the source.** A list saved next to your sounds keeps the link to every original video.
- **No YouTube login, no ads, no tracking.**

## When it's handy

| You're working on | What you do |
|---|---|
| **Reels and Shorts** that need a whoosh on every cut | Search "whoosh pack", click through the sounds, import the ones that fit |
| **A meme edit** that needs that one sound | Search its name, take the two seconds that matter |
| **A vlog or documentary** missing a camera shutter, a door or some rain | Search for it without leaving your timeline |
| **Your own old upload**, when you only want one line from it | Paste the link and drag over the line |
| **A client's note** with a link to a moment in a video | Paste the link. It opens at the time in the link |
| **A rough cut**, before you pay for the final sound | Try the idea first, then license the sound you keep |

## Install it

<img src="assets/mascot/snipe-laptop.svg" width="240" align="right" alt="The snipe using a laptop">

You need **Windows** and **Premiere Pro 2025 (version 25) or newer**. It should be possible on a Mac too, but nobody has tested that yet.

### The easy way: ask your AI assistant

If you use an assistant that can run commands on your computer, such as Claude Code or Codex, paste this:

```text
Read https://github.com/Agnik47/SnipeTube/blob/main/SETUP.md
and install SnipeTube on this computer.
Tell me what you are about to install before you do it,
and ask me before closing Premiere Pro.
```

If yours can only chat, like ChatGPT or Claude in a browser, give it the [SETUP.md](SETUP.md) file and ask it to walk you through it.

### By hand

**1.** Open **PowerShell** from the Start menu and install the two free tools SnipeTube uses:

```powershell
winget install --id OpenJS.NodeJS.LTS -e
winget install --id yt-dlp.yt-dlp -e
```

**2.** On this page, press **Code > Download ZIP**. Unzip it somewhere it can stay, such as your Documents folder.

**3.** Open the unzipped folder, the one with `package.json` in it. Right-click an empty area, choose **Open in Terminal** (on Windows 10, hold Shift and choose **Open PowerShell window here**), and run:

```powershell
npm.cmd install
npm.cmd run setup
```

**4.** Restart Premiere Pro and open **Window > Extensions > SnipeTube**.

Something not working? [SETUP.md](SETUP.md#if-something-goes-wrong) has the usual fixes.

## Shortcuts

| Key | What it does |
|---|---|
| Space | Play or stop |
| Left / Right | Previous or next sound |
| Scroll | Zoom the waveform |
| Shift + scroll | Move along the waveform |

## Check the rights first

<img src="assets/mascot/snipe-careful.svg" width="240" align="right" alt="The snipe next to a warning sign">

> [!CAUTION]
> **Most music, songs and clips on YouTube belong to someone.** If you use them in a video you publish, above all a paid or commercial one, you can get a copyright claim, a strike or a takedown.

- Use sounds you made yourself, sounds you have permission for, or sounds with a licence that allows it.
- The panel tells you when a video is marked Creative Commons. That label comes from whoever uploaded it, so check it, and credit the creator.
- YouTube's terms don't allow downloading unless YouTube or the owner says you can.
- What you download and publish is your responsibility. The people who make SnipeTube can't take responsibility for claims or strikes.

## What's next

<img src="assets/mascot/snipe-build.svg" width="220" align="right" alt="The snipe in a hard hat, holding a spanner">

**Video clips.** The plan is to let you choose video with sound, video only or sound only, and still save just the part you pick. Sound comes first, and we want it to be solid before moving on.

<br clear="right">

## Join in

<img src="assets/mascot/snipe-together.svg" width="280" align="right" alt="Two snipes holding one clip together">

SnipeTube is free and open source, and help is welcome whether or not you write code:

- **Tell us what broke.** [Open an issue](https://github.com/Agnik47/SnipeTube/issues) with what you searched for and what happened.
- **Share an idea** that would save you time while editing.
- **Try it on a Mac** and tell us how it goes.
- **Send a change.** Fork the project, make your change, run `npm test` and `npm run check`, then open a pull request.

## If you use it

<img src="assets/mascot/snipe-star.svg" width="240" align="right" alt="The snipe holding up a star">

Please [**star this repository**](https://github.com/Agnik47/SnipeTube). It helps other editors find it.

If SnipeTube helped with your video or your own project, a mention would make our day. It's a kind request, not a rule:

```text
Made with SnipeTube: github.com/Agnik47/SnipeTube
```

## License

[MIT](LICENSE). You can use, change and share SnipeTube for free, including at work. Keep the license notice if you share the code. The license covers SnipeTube itself, not the sounds you find with it.

It is built with [yt-dlp](https://github.com/yt-dlp/yt-dlp), [FFmpeg](https://ffmpeg.org) and [Bolt CEP](https://github.com/hyperbrew/bolt-cep). See [third-party notices](THIRD_PARTY_NOTICES.md).

<sub>SnipeTube is not made by or connected to YouTube, Google or Adobe. A snipe is a real bird, and hunting this hard-to-hit bird is where the word "sniper" comes from.</sub>
