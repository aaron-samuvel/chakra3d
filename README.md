# Chakra3D — every car, every angle, one spin

[Try the Lamborghini Revuelto 360° demo](https://chakra3d.onrender.com/car.html?slug=lamborghini-revuelto)

> **Chakra** means wheel. Chakra3D is a 360° car showroom that runs entirely
> in the browser: pick a car, drag it around, and see every angle — no app,
> no account, no downloads. Each car is photographed as 144 frames (one full
> spin, 2.5° per frame) and the site plays those frames back as a smooth,
> scrubbable turntable, with hotspots that explain the details that matter.

Built by **Aaron Samuvel** — a production-ready showcase with a Spring Boot
backend, a custom vanilla-JS 360° viewer, a lazy-loaded Three.js hero, and
Motion-powered transitions. Dark studio showroom, brass accents, its own
identity — not a copy of Any3D or CarWale.

**What makes it different:** the cars are not live 3D models streamed from a
server. They are pre-rendered frame packs — 144 studio frames per car — so
the viewer is light, fast, and works in any browser, even on a weak
connection. Specs, prices, variants and EMI come from CarWale snapshots
(December 2026) and live in one data file, so the lineup can change without
touching any code.

**Launch lineup:** 3 Indian cars + 3 supercars — Mahindra Thar, Tata Nexon,
Toyota Fortuner, Lamborghini Revuelto, Porsche 911 (992) and Ford Mustang.

The Lamborghini Revuelto has a live 144-frame pack. Cars without a pack show
a "360° pack coming soon" state with a generated poster. The Spring Boot pack
status endpoint tells the viewer when a pack is ready.

## Launch lineup

| Segment | Car | Price (ex-showroom) | Pack |
|---|---|---|---|
| Indian | Mahindra Thar (Thar OG) | ₹10.32 – 18.99 Lakh | coming soon |
| Indian | Tata Nexon | ₹8.00 – 15.60 Lakh* | coming soon |
| Indian | Toyota Fortuner | ₹35.11 – 50.97 Lakh | coming soon |
| Supercar | Lamborghini Revuelto | ₹8.70 Cr (avg) | 144 frames available |
| Supercar | Porsche 911 Carrera 4 GTS (992) | ₹3.34 Cr | coming soon |
| Supercar | Ford Mustang GT Fastback | ₹74.61 Lakh (last recorded) | coming soon |

\* Nexon figures are **indicative** — confirm on CarWale before
launch (flagged `dataStatus: "indicative"` in `frontend/data/cars.json` and
shown with a badge on that car page). All prices are CarWale snapshots
from **December 2026**; the site shows a "prices as of" date on every page.
The 911 is now the current **992 generation**, which fixes the earlier
CarWale generation mismatch (the old 991.2 figures are gone).

**Model/licence state** (see `../files/car-model-shortlist-free-only.md`):
the approved free lineup is Thar, Nexon (via Blendkit), Fortuner VRZ,
Lamborghini Revuelto (Blendkit, $0 verified), Porsche 911 992 (Blendkit),
Ford Mustang (Blendkit). Nexon + Fortuner VRZ still need live $0
verification; the lineup is conditional on the models verifying/working well.

## Project structure

```
chakra3d/
├── README.md                 ← this file
├── pom.xml                   ← Spring Boot 3.2.5, Java 17, Maven
├── Dockerfile                ← multi-stage, layered jar (Render)
├── render.yaml               ← Render Blueprint (free tier web service)
├── sync-static.sh            ← copy frontend + packs into the jar resources
├── frontend/                 ← canonical web source (edit here)
│   ├── index.html            ← homepage: hero, filters, car grid
│   ├── car.html              ← car detail (tabs, viewer, specs, EMI)
│   ├── compare.html          ← compare up to 3 cars
│   ├── css/style.css         ← the whole design system
│   ├── js/
│   │   ├── config.js         ← API base URL (one file per environment)
│   │   ├── app.js            ← data loading, homepage, compare state
│   │   ├── hero3d.js         ← Three.js hero + page transitions (lazy)
│   │   ├── viewer.js         ← vanilla-JS 360° viewer
│   │   ├── car-page.js       ← car detail rendering
│   │   ├── emi.js            ← EMI calculator + amortisation
│   │   └── compare.js        ← compare table + verdict
│   ├── data/cars.json        ← THE catalogue: all 6 cars, one file
│   └── assets/posters/       ← generated SVG posters (placeholders)
├── src/                      ← Spring Boot source (standard Maven layout)
│   └── main/java/com/chakra3d/
│       ├── Chakra3dApplication.java
│       ├── config/WebConfig.java        ← CORS + pack cache policy
│       ├── controller/CarController.java  ← GET /api/cars[/{slug}]
│       ├── controller/PackController.java ← GET /packs/… + /api/packs/{slug}/status
│       ├── model/ (Car, PackManifest, Hotspot)
│       └── service/CarService.java    ← loads data/cars.json
│   └── main/resources/
│       ├── application.properties     ← port, CORS, packs dir, logging
│       ├── data/cars.json             ← synced copy of the catalogue
│       └── static/                    ← synced copy of frontend/ + packs/
├── packs/
│   ├── README.md             ← pack format + how to add a car
│   └── _template/manifest.json ← example manifest (144-point hotspots)
└── tools/
    └── generate_posters.py   ← regenerate the SVG posters
```

## Run it in VS Code

### Option A — frontend only (quickest check)

```bash
cd chakra3d/frontend
python3 -m http.server 8000
# open http://localhost:8000
```

The pages load the catalogue from `data/cars.json` when the API is absent,
so the whole site works as plain static files. The viewer shows
"pack coming soon" until packs exist.

### Option B — full stack (Spring Boot)

Prerequisites: **Java 17 + Maven 3.9+**.

```bash
cd chakra3d
./sync-static.sh          # copy frontend + packs into src/main/resources/static/
mvn spring-boot:run       # serves on http://localhost:8080
```

**On this VM only:** Maven cannot download through the egress proxy (its
HTTP clients cannot use the proxy — curl can), so the local Maven repo is
pre-seeded with everything the build needs. Run Maven offline against it:

```bash
export JAVA_HOME=~/workspace/tools/jdk-17
~/workspace/tools/maven-3.9.9/bin/mvn -o -Dmaven.repo.local=$HOME/.m2/repository \
  -s $HOME/.m2/settings.xml clean package   # 5 tests, 0 failures
java -jar target/chakra3d-0.1.0.jar          # serves on http://localhost:8080
```

If the repo ever needs re-seeding (new dependency added), run
`python3 ~/workspace/tools/seed-m2.py .` — it resolves the dependency trees
itself and downloads every artifact with curl. On a normal machine (and on
Render) plain `mvn spring-boot:run` / `mvn package` work — no seeding needed.

Endpoints to try:

| URL | What it does |
|---|---|
| `http://localhost:8080/` | Homepage |
| `http://localhost:8080/car.html?slug=mahindra-thar` | A car page |
| `http://localhost:8080/compare.html` | Compare |
| `http://localhost:8080/api/cars` | All cars (JSON) |
| `http://localhost:8080/api/cars/mahindra-thar` | One car |
| `http://localhost:8080/api/packs/mahindra-thar/status` | `{"ready": false}` until a pack is added |
| `http://localhost:8080/actuator/health` | `{"status": "UP"}` — Render health check |

Build the jar:

```bash
./sync-static.sh
mvn -DskipTests package        # or `mvn package` to run the 5 smoke tests
java -jar target/chakra3d-0.1.0.jar
```

(On this VM use the offline form above — plain `mvn package` cannot reach
Maven Central through the egress proxy.)

## Add a frame pack (no code changes)

1. Render the car into 144 frames (1600×900 WebP q82), `rotate/0001.webp` …
   `rotate/0144.webp`, plus `poster.webp` (= frame 0001) and a `manifest.json`
   (see `packs/README.md` and `packs/_template/manifest.json`).
2. Drop the folder under `packs/{slug}/` **and** under
   `src/main/resources/static/packs/{slug}/` (or just re-run `./sync-static.sh`).
3. Restart the backend (or just refresh — the manifest is served no-cache).
4. Check `GET /api/packs/{slug}/status` → `{"ready": true}`.

Hotspots: each hotspot needs exactly 144 projected points (real 3D
projection + occlusion, never guessed); `null` where the feature faces away.

## Swap a car (data-driven)

Everything about a car lives in **`frontend/data/cars.json`** — one object
per car: name, prices, engine, spec categories, variants, colours, features.
To swap the lineup, edit that one file,
re-run `./sync-static.sh`, restart. No HTML/JS/Java changes needed.

## Deploy

### Backend → Render (production)

Vercel **cannot** host a Spring Boot JVM server, so the backend goes on
Render and the frontend can go on Vercel (or stay on Render with the backend).

1. Push this repo to GitHub.
2. Render dashboard → **New → Blueprint** → select the repo.
   `render.yaml` creates the web service (Docker, free tier).
3. Render sets `$PORT` automatically; the app listens on it. Health check:
   `/actuator/health`.

Free-tier notes: 512 MB RAM (heap capped at 384 MB in the Dockerfile); the
service sleeps after 15 min idle and takes ~30–60 s to wake. No persistent
disk on the free tier — packs ship **inside the jar**; to add a pack, add it
to `packs/`, re-run `./sync-static.sh`, and redeploy.

### Frontend → Vercel (optional, split deployment)

1. Deploy the `frontend/` folder on Vercel (or serve it from the backend —
   the default, no extra step).
2. Set `window.CHAKRA_API_BASE = 'https://<your-service>.onrender.com'` in
   `frontend/js/config.js`.
3. Set `CORS_ALLOWED_ORIGINS=https://<your-vercel-domain>` on the Render
   service (environment variable). The backend's CORS config reads it.

### Environment variables

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `8080` | HTTP port (set by Render automatically) |
| `PACK_DIR` | *(empty = in-jar packs)* | Filesystem directory holding pack folders |
| `CORS_ALLOWED_ORIGINS` | `*` | Comma-separated origins for `/api/**` and `/packs/**` |
| `JAVA_OPTS` | `-Xmx384m` (Dockerfile) | JVM options |

## What the site borrows (and what it skips)

Borrowed from the reference research: poster-first lazy loading, drag scrub
+ auto-spin that stops on interaction + keyboard controls, hotspot dots with
detail sheets, GSAP scroll chapters (including scroll-to-rotate), compare up
to 3 cars, colour swatches + variant lists, download/share current frame,
EMI calculator with amortisation schedule, price + EMI shown together.
Skipped: live 3D engines for the cars (the 360° viewer is frame packs, not
a live engine — Three.js is used only for the hero scene and page
transitions, lazy-loaded), real-time recolouring, AR, autoplay video heroes,
accounts, ads, dealer/marketplace clutter, and any copied look or photo.

## Credits & licences

- Car data: CarWale snapshots, December 2026 (see `pricesAsOf` in the data).
- 3D model credits belong in each pack's `manifest.json` (`modelCredit`) —
  BlendSwap models are CC-BY and require attribution to their authors.
- Site imagery is our own rendered frame packs, never copied photos.
