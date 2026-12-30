# SoundSnip

A Premiere Pro panel that searches YouTube, lets you pick a few seconds, and imports only that part as a WAV.

For personal use. YouTube's terms don't allow downloading without permission, and most sounds and music belong to someone, so check the rights before you publish. `SoundSnip sources.csv`, saved next to your sounds, lists where each one came from.

## Using it

1. In Premiere: **Window > Extensions > SoundSnip**.
2. Search, or paste a YouTube link. Links with a start time open at that time.
3. Click a result. Packs are split into separate sounds, named from the video's chapters when it has them.
4. Click a sound to hear it, or drag on the waveform to choose your own range. Drag the amber edges to adjust it.
5. Change the name if you like, then press **Import**.

The sound goes into the "Sound Effects" bin. With **Place at playhead** on, it also goes on the first audio track that is empty at that point, starting from A2. Existing clips are never overwritten.

| Control | Action |
|---|---|
| Space | Play or stop |
| Left / Right | Previous / next sound |
| Scroll | Zoom the waveform |
| Shift + scroll | Move along the waveform |

Videos longer than 10 minutes are shown 10 minutes at a time. Turn off **Sound effects only** to search for music, memes or dialogue.

## Needs

- yt-dlp and ffmpeg (8 or newer is much faster with long videos)
- Node.js, which yt-dlp uses for some videos

If videos stop opening, YouTube has probably changed something. Update yt-dlp:

    python -m pip install -U "yt-dlp[default]"

## Developing

    npm run build            build into dist/cep, which Premiere is linked to
    npm test                 engine and import-rule tests
    npm run check            type checks
    npm run doctor           check the installation
    npm run uninstall-panel  remove the panel from Premiere

After a build, choose **Refresh** in the panel's menu.
