#!/usr/bin/env python3
"""Generate Chakra3D poster placeholders (SVG, 1600x900).

These are PLACEHOLDERS until the real 144-frame packs are rendered — clean
studio-style posters with an abstract side-profile silhouette per body type.
No photos, no brand logos, no copied imagery. Re-run any time:
    python3 tools/generate_posters.py
"""
import os

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                   "frontend", "assets", "posters")

# Abstract side-profile silhouettes (viewBox 1600x900, ground line y=640).
SILHOUETTES = {
    # Boxy off-roader (Thar).
    "suv": "M380 640 L380 470 Q380 440 410 435 L520 425 L600 330 Q610 315 630 315 L850 315 Q870 315 885 330 L960 425 L1180 435 Q1230 440 1230 480 L1230 590 Q1230 640 1180 640 L1130 640 A95 95 0 0 0 940 640 L700 640 A95 95 0 0 0 510 640 Z",
    # Low wedge (supercars).
    "supercar": "M330 640 L360 560 Q370 545 395 542 L640 520 L780 430 Q800 418 830 418 L980 418 Q1000 418 1015 432 L1100 520 L1240 540 Q1275 548 1275 580 L1275 600 Q1275 640 1235 640 L1160 640 A90 90 0 0 0 980 640 L700 640 A90 90 0 0 0 520 640 Z",
    # Compact hatch (Swift).
    "hatch": "M400 640 L405 520 Q408 495 435 490 L560 470 L660 390 Q675 378 700 378 L880 378 Q905 378 920 392 L1000 470 L1180 485 Q1215 490 1215 525 L1215 595 Q1215 640 1170 640 L1120 640 A85 85 0 0 0 950 640 L700 640 A85 85 0 0 0 530 640 Z",
}

CARS = [
    ("mahindra-thar", "Mahindra Thar", "SUV · 360° pack coming soon", "suv", "#e0a63c"),
    ("tata-nexon", "Tata Nexon", "SUV · 360° pack coming soon", "suv", "#7a5fd0"),
    ("toyota-fortuner", "Toyota Fortuner", "SUV · 360° pack coming soon", "suv", "#c9a227"),
    ("lamborghini-revuelto", "Lamborghini Revuelto", "Supercar · 360° pack coming soon", "supercar", "#e8702a"),
    ("porsche-911", "Porsche 911 Carrera 4 GTS", "Supercar · 360° pack coming soon", "supercar", "#e0a63c"),
    ("ford-mustang", "Ford Mustang GT Fastback", "Supercar · 360° pack coming soon", "supercar", "#c40000"),
]

TEMPLATE = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" role="img" aria-label="{name} poster">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#20242a"/><stop offset="1" stop-color="#101215"/>
    </linearGradient>
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a4048"/><stop offset="1" stop-color="#22262c"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.55" r="0.55">
      <stop offset="0" stop-color="{accent}" stop-opacity="0.22"/>
      <stop offset="1" stop-color="{accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#bg)"/>
  <rect width="1600" height="900" fill="url(#glow)"/>
  <ellipse cx="800" cy="655" rx="560" ry="26" fill="#000" opacity="0.45"/>
  <path d="{sil}" fill="url(#body)" stroke="#4a5058" stroke-width="2"/>
  <circle cx="605" cy="640" r="88" fill="#14161a" stroke="#2e333b" stroke-width="3"/>
  <circle cx="605" cy="640" r="34" fill="none" stroke="{accent}" stroke-width="3"/>
  <circle cx="1070" cy="640" r="88" fill="#14161a" stroke="#2e333b" stroke-width="3"/>
  <circle cx="1070" cy="640" r="34" fill="none" stroke="{accent}" stroke-width="3"/>
  <g fill="none" stroke="{accent}" stroke-width="2" opacity="0.85">
    <line x1="605" y1="560" x2="605" y2="720"/><line x1="525" y1="640" x2="685" y2="640"/>
    <line x1="1070" y1="560" x2="1070" y2="720"/><line x1="990" y1="640" x2="1150" y2="640"/>
  </g>
  <text x="800" y="790" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="54" fill="#edeae3">{name}</text>
  <text x="800" y="838" text-anchor="middle" font-family="system-ui, sans-serif" font-size="24" letter-spacing="4" fill="{accent}">{sub}</text>
</svg>
"""


def main():
    os.makedirs(OUT, exist_ok=True)
    for slug, name, sub, body, accent in CARS:
        svg = TEMPLATE.format(name=name, sub=sub, sil=SILHOUETTES[body], accent=accent)
        path = os.path.join(OUT, slug + ".svg")
        with open(path, "w", encoding="utf-8") as f:
            f.write(svg)
        print("wrote", path)


if __name__ == "__main__":
    main()
