# Hotspot sounds — sources, licences, mapping

The viewer plays a short real recording when a visitor clicks a hotspot dot.
The sounds are embedded as base64 in `frontend/js/sounds-data.js` (synced
into the jar by `sync-static.sh`) — the GitHub snapshot push rejects binary
files, so no .mp3 ships in the repo. The module is dynamically imported ONLY
on the first hotspot click, so it is never fetched on page load and the viewer
stays fast; the clicked part's sound is then decoded into a Blob URL and
cached. Total: 9 sounds, ~213 KB of MP3, ~292 KB as base64 in the module.

## Sources and licences

All files are real recordings, free for commercial use. No audio was ripped
from YouTube and no copyrighted recording is used.

| File | Recording | Source | Licence |
|---|---|---|---|
| `engine-rev.mp3` | "Car engine start" (Mixkit id 1566) | https://mixkit.co/free-sound-effects/car/ | Mixkit Sound Effects Free License |
| `door-close.mp3` | "Car door close" (Mixkit id 3129), trimmed to the first 2 s | https://mixkit.co/free-sound-effects/car/ | Mixkit Sound Effects Free License |
| `horn.mp3` | "Car horn" (Mixkit id 718) | https://mixkit.co/free-sound-effects/car/ | Mixkit Sound Effects Free License |
| `tyre-roll.mp3` | "Fast car drive by" (Mixkit id 1538) | https://mixkit.co/free-sound-effects/car/ | Mixkit Sound Effects Free License |
| `intake-whoosh.mp3` | "Speeding swoosh" (Mixkit id 1484) | https://mixkit.co/free-sound-effects/car/ | Mixkit Sound Effects Free License |
| `camera-shutter.mp3` | "Camera shutter click" (Mixkit id 1133) | https://mixkit.co/free-sound-effects/camera/ | Mixkit Sound Effects Free License |
| `switch-click.mp3` | "Interface device click" (Mixkit id 2577) | https://mixkit.co/free-sound-effects/technology/ | Mixkit Sound Effects Free License |
| `audio-chime.mp3` | "Crystal chime" (Mixkit id 3108) | https://mixkit.co/free-sound-effects/chime/ | Mixkit Sound Effects Free License |
| `seatbelt-click.mp3` | "Buckling on seatbelt clattering" by natalie, trimmed to the buckle click at ~3.2–4.4 s, converted OGG → MP3 | https://commons.wikimedia.org/wiki/File:Buckling_on_seatbelt_clattering.ogg | Public domain |

Mixkit Sound Effects Free License (https://mixkit.co/license/): royalty-free,
free for commercial and personal projects, no attribution required (attribution
appreciated). The sounds must not be redistributed on their own as stock, and
must not be registered with a rights-management service (e.g. YouTube Content
ID). Here they are embedded in the website only, never distributed standalone,
which the licence allows.

All files were re-encoded to MP3 96 kbps for size; the two long ones were
trimmed to the actual event (door close: first 2 s; seatbelt: the buckle click).

## Per-part mapping (`frontend/js/viewer.js`, `SOUND_MAP`)

Matched by hotspot-id keyword, in priority order; anything unmatched gets the
subtle switch click. The same mapping drives pack hotspots and preview dots,
so it works for every car and for future packs.

| Hotspot id contains | Sound | Why |
|---|---|---|
| `exhaust`, `powertrain`, `engine`, `launch` | `engine-rev.mp3` | Engine start / rev — the part's real voice |
| `horn` | `horn.mp3` | Car horn (no hotspot uses it yet; ready for one) |
| `tailgate`, `door` | `door-close.mp3` | Door/tailgate close thunk |
| `wheel` | `tyre-roll.mp3` | Tyre rolling / drive-by |
| `camera` | `camera-shutter.mp3` | Camera shutter click |
| `seat` | `seatbelt-click.mp3` | Seatbelt buckle click |
| `intake` | `intake-whoosh.mp3` | Air-intake whoosh |
| `audio`, `chime` | `audio-chime.mp3` | Short melodic chime for the audio system |
| `light`, `headlight`, `touchscreen`, `screen`, `chrono`, `awd`, `steering`, `lift`, `terrain`, `brake`, `glass`, `canopy` (and anything unmatched) | `switch-click.mp3` | Subtle real mechanical click — these parts have no natural sound of their own |

## Behaviour

- Sound plays only on a hotspot click (a user gesture — no autoplay block).
- Mute/unmute toggle in the viewer toolbar; the choice is remembered in
  `localStorage` (`chakra3d-sound-muted`). Works with or without a pack.
- One sound at a time: starting a new one stops the previous.
