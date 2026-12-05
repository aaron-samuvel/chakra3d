# Frame packs — how to add a car

A car appears in the 360° viewer only when its pack is here. The site ships
with **no packs** — every car shows "360° pack coming soon" until you add one.
No code changes are needed to add a pack: drop the folder in and restart
(or just refresh — the manifest is served with no-cache).

## Pack layout

```
packs/
  _template/            ← example manifest (2 hotspots, 144 points each)
  mahindra-thar/
    manifest.json       ← pack metadata (see below)
    poster.webp         ← poster = frame 0001 (1600×900 WebP)
    rotate/
      0001.webp … 0144.webp   ← 144 frames, 1600×900 WebP q82
```

Same shape as the Any3D packs: 144 frames, 2.5° per frame, seamless loop
(frame 144 → frame 1 must look continuous).

## manifest.json

```json
{
  "slug": "mahindra-thar",
  "name": "Mahindra Thar",
  "frames": 144,
  "background": "#45474b",
  "colour": "Stealth Black",
  "modelCredit": "aakash2__2 (CC-BY 4.0)",
  "hotspots": [
    {
      "id": "headlight",
      "title": "LED headlight",
      "text": "Short detail shown when the visitor taps the dot.",
      "points": [[0.21, 0.42], [0.22, 0.42], null, ...]
    }
  ]
}
```

- `background` — hex measured from the frame edges; used for the viewer backdrop.
- `colour` — the colour the pack was rendered in (shown on the Colours tab).
- `modelCredit` — the 3D model's author, for CC-BY attribution.
- `hotspots[].points` — **exactly 144 entries**, one per frame: `[x, y]` in
  0..1 relative coordinates (real 3D projection + occlusion, never guessed),
  or `null` when the feature faces away on that frame.

## Where packs live

- **Local / in the jar:** `src/main/resources/static/packs/{slug}/` — the
  sync script copies `packs/` there at build time (see `sync-static.sh`).
- **On a server with a volume:** set the `PACK_DIR` environment variable to
  the directory that holds the pack folders, e.g. `PACK_DIR=/data/packs`.
  The backend serves filesystem packs first, then falls back to the jar.

## Checking a pack

```
GET /api/packs/{slug}/status   → { "ready": true, "frames": 144, ... }
```

If `ready` is false, the viewer keeps its "coming soon" state.
