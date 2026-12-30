# SnipeTube pictures

Everything here is flat artwork made for SnipeTube. SVG files stay sharp at any size and can be animated. PNG files have a transparent background unless noted.

| Folder | What's in it |
|---|---|
| `logo/` | `icon` (dark tile, for profile pictures), `mark-amber`, `mark-white` and `mark-black` (the symbol alone), `wordmark-for-dark` and `wordmark-for-light` (symbol and name) |
| `mascot/` | The snipe in 17 poses |
| `parts/` | Single objects to move around in a video: clip, timeline, waveform, cursor, arrow, tick, star and more |
| `video/` | Full-frame cards, wide (`16x9`, 1920 x 1080) and tall (`9x16`, 1080 x 1920): title, four steps, check the rights, open source, plain background |
| `panel/` | The real panel at double size, showing demo sounds made for these pictures |
| `readme/` | Pictures used in the main README |
| `banner.png` | Logo, line and bird in one wide picture |
| `social-preview.png` | For GitHub: Settings > General > Social preview |

## The snipe

A snipe is a real wading bird with a very long beak. It is not a sparrow.

| Pose | Use it for |
|---|---|
| `idle` | Standing around |
| `hello` | Greeting |
| `search` | Looking for a sound |
| `listen` | Previewing |
| `cut` | Choosing a part |
| `pick` | Taking a clip out of a timeline. The main picture |
| `deliver` | Importing |
| `fly` | Moving from one place to another |
| `done` | Finished |
| `laptop` | Setup and AI assistants |
| `build` | Work in progress |
| `careful` | Warnings |
| `think` | Questions |
| `star` | Asking for a star |
| `thanks` | Thank you |
| `together` | Contributing |
| `sleep` | Nothing to do |

## Animating it

Each pose uses the same bird in the same place, so you can cut between poses. The drawing is 320 units wide, and its parts are named groups:

| Group | Turn it around this point (x, y) |
|---|---|
| `head` (holds `beak` and `eye`) | 157, 40 |
| `wing` | 175, 55 |
| `legs` | 184, 85 |
| `clip`, `timeline`, `magnifier`, `star` and other props | Their own centre |

In `together`, names start with `left-` or `right-`.

Keep movement small and plain: a head tilt, a blink, a clip sliding out. No glow, no bounce.

## Colours

| Colour | Hex | Use |
|---|---|---|
| Amber | `#ffb224` | The logo and the chosen part. Nothing else |
| On amber | `#2b1c00` | Marks and text on amber |
| Background | `#212121` | Cards |
| Timeline | `#151515` | The strip the bird stands on |
| Waveform | `#4d4d4d` | Sound that isn't chosen |
| Text | `#ececec` | Headings |
| Quiet text | `#a3a3a3` | Everything else |
| Feathers | `#c4a982` `#6e5638` `#efe3cd` | Body, wing, belly |
| Beak and legs | `#8d7550` | |

The lettering is Segoe UI Semibold.
