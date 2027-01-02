# Contributing to Chakra3D

Thanks for helping with the 360° car showroom. This project has its own
identity and a few firm rules — please read them before opening a PR.

## Ground rules

- **Honest labelling, always.** Every car is labelled as what it actually
  is: exact generation and trim where proven, "price on request" where a
  car was never sold in India or no verified price exists. Never invent
  prices, EMI figures, specs or badges.
- **Our own imagery only.** Site visuals are our rendered frame packs.
  Do not add copied photos, real brand/film logos, or hotspot markings,
  sounds and preview dots (removed by design).
- **Minimal UI.** Few words, big viewer, dark studio look. Every tab and
  control must work with real content — no dead or hardcoded tabs.
- **A car is complete only with both views:** the 144-frame 360° spin and
  the 48-frame exploded view. Don't redo packs that already exist.
- **Free models only** ($0 total). Each pack's `manifest.json` carries its
  model credit; keep attribution intact.

## Making changes

- Car data lives in one file: `frontend/data/cars.json`. Edit there, then
  re-run `./sync-static.sh` so the synced copy in
  `src/main/resources/` matches — never edit the synced copy by hand.
- Frontend-only check: `cd frontend && python3 -m http.server 8000`
- Full stack (Java 17 + Maven 3.9+): `./sync-static.sh && mvn spring-boot:run`
- Tests: `mvn package` runs the smoke tests.
- Adding a frame pack: see "Add a frame pack" in `README.md` and
  `packs/README.md` for the format.

## Before you call it done

A green build is not enough. Check the real page behaviour — console
errors, failed requests, and visual state on desktop and mobile — and
re-check after deploy. Note in the PR what you verified and what you
could not check. Remember the Render free tier sleeps after ~15 min
idle, so a slow first load is expected, not a bug to "fix" silently.

Security issues: please use the private route in `SECURITY.md`, not a
public issue.
