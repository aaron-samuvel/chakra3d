#!/usr/bin/env python3
"""Rewrite chakra3d/frontend/data/cars.json to the approved launch lineup:
Mahindra Thar, Tata Nexon, Toyota Fortuner, Lamborghini Revuelto,
Porsche 911 (992), Ford Mustang.
Thar/Nexon entries are kept from the existing file (only `similar` updated);
Fortuner/Revuelto/Mustang come from files/car-data-new-cars.md;
911 is rewritten to the current 992 generation from files/car-data-carwale.md.
Swift / Huracan / 488 are removed."""
import json

SRC = "/home/hatch/workspace/goals/new-website-similar-to-any3d/chakra3d/frontend/data/cars.json"

with open(SRC) as f:
    data = json.load(f)

by_slug = {c["slug"]: c for c in data["cars"]}
thar = by_slug["mahindra-thar"]
nexon = by_slug["tata-nexon"]
thar["similar"] = ["tata-nexon", "toyota-fortuner"]
nexon["similar"] = ["mahindra-thar", "toyota-fortuner"]

fortuner = {
    "bodyType": "SUV",
    "bootLitres": 296,
    "brand": "Toyota",
    "colours": ["Sparkling Black Crystal Shine", "Super White", "Attitude Black",
                "Avant-Garde Bronze", "Platinum White Pearl", "Silver Metallic"],
    "dataSource": "CarWale",
    "dataStatus": "verified",
    "dimensions": {"heightMm": 1835, "lengthMm": 4795, "wheelbaseMm": 2745, "widthMm": 1855},
    "discontinued": False,
    "emiFrom": 66464,
    "emiNote": "EMI from ~Rs 66,464/month for 5 years (base 4x2 petrol, CarWale comparison pages).",
    "engine": {"displacementCc": 2755, "fuel": "Petrol / Diesel", "powerBhp": 201,
               "torqueNm": 500,
               "type": "2.7L petrol / 2.8L turbo diesel / 2.8L mild-hybrid diesel"},
    "features": ["8-inch infotainment touchscreen with wireless Apple CarPlay/Android Auto",
                 "7 airbags standard", "360° camera (higher trims)",
                 "LED headlamps with DRLs", "Powered tailgate",
                 "Dual-zone climate control", "Powered driver seat", "Cruise control",
                 "Drive modes (Eco/Normal/Sport) + 4x4 terrain modes",
                 "Wireless charger", "Connected-car tech", "18-inch alloy wheels"],
    "fuelTankLitres": 80,
    "generation": "Current model (13 variants)",
    "groundClearanceMm": 225,
    "hotspots": [],
    "lastRecorded": False,
    "mileageKmpl": "10.3 (petrol, ARAI) / 14.4 (diesel, ARAI)",
    "name": "Toyota Fortuner",
    "notes": "VRZ trim does not exist in India — the 3D model is sold as 'Fortuner VRZ' "
             "(a Southeast Asian trim). Renders should match the Indian Fortuner. "
             "The model's 4,547,000 faces / 734 MB .blend is extremely heavy and "
             "likely needs decimation before rendering.",
    "packColour": "Platinum White Pearl",
    "packStatus": "coming-soon",
    "performance": {"topSpeedKmph": 180, "zeroToHundred": 10.4},
    "priceExShowroom": {"maxLakh": 50.97, "minLakh": 35.11},
    "priceNote": "Base variant on-road Mumbai Rs 42.05 Lakh "
                 "(includes RTO Rs 4.91 Lakh, insurance Rs 1.67 Lakh).",
    "priceOnRoad": {"city": "Mumbai", "maxLakh": 61.82, "minLakh": 42.05},
    "seating": 7,
    "segment": "Indian",
    "similar": ["mahindra-thar", "tata-nexon"],
    "slug": "toyota-fortuner",
    "specCategories": [
        {"items": [
            {"label": "Engines",
             "value": "2.7L petrol (164 bhp); 2.8L turbo diesel (201 bhp); "
                      "2.8L mild-hybrid diesel (201 bhp)"},
            {"label": "Max power", "value": "201 bhp @ 3400 rpm (diesel)"},
            {"label": "Max torque", "value": "420 Nm (manual) / 500 Nm (automatic)"},
            {"label": "Transmission",
             "value": "6-speed manual / 6-speed torque-converter automatic"},
            {"label": "Drivetrain", "value": "2WD and 4WD"},
            {"label": "Mileage (ARAI)",
             "value": "10.3 kmpl petrol / 14.4 kmpl diesel / 14.6 kmpl mild hybrid"},
            {"label": "0–100 km/h",
             "value": "~10.4–11.2 s (carandbike; CarWale does not list a figure)"},
            {"label": "Top speed", "value": "~180 kmph"}],
         "name": "Engine & Performance"},
        {"items": [
            {"label": "Seating", "value": "7 seats"},
            {"label": "Boot space", "value": "296 litres (expandable, third row folded)"},
            {"label": "Ground clearance", "value": "225 mm"},
            {"label": "Fuel tank", "value": "80 litres"},
            {"label": "Length × Width × Height", "value": "4795 × 1855 × 1835 mm"},
            {"label": "Wheelbase", "value": "2745 mm"}],
         "name": "Capacity & Dimensions"},
        {"items": [
            {"label": "ANCAP rating", "value": "5-star"},
            {"label": "Airbags", "value": "7"},
            {"label": "ABS with EBD", "value": "Yes"},
            {"label": "VSC with brake assist", "value": "Yes"},
            {"label": "Traction control", "value": "Yes"},
            {"label": "Rear parking sensors", "value": "Yes"}],
         "name": "Safety"}],
    "status": "current",
    "tagline": "The one that rules every road.",
    "transmission": "6-speed manual / 6-speed torque-converter automatic; 2WD & 4WD",
    "variants": [
        {"adds": ["Base trim", "2.7L petrol", "6-speed automatic"],
         "name": "4x2 Petrol 2.7L AT", "priceMaxLakh": 35.11, "priceMinLakh": 35.11},
        {"adds": ["2.8L turbo diesel, 201 bhp", "6-speed manual"],
         "name": "4x2 Diesel 2.8L MT", "priceMaxLakh": 35.75, "priceMinLakh": 35.75},
        {"adds": ["Black-themed styling (launched 13 Oct 2026)", "Diesel manual"],
         "name": "Leader Edition 2WD Diesel MT", "priceMaxLakh": 36.51, "priceMinLakh": 36.51},
        {"adds": ["500 Nm automatic", "6-speed torque-converter"],
         "name": "4x2 Diesel 2.8L AT", "priceMaxLakh": 37.99, "priceMinLakh": 37.99},
        {"adds": ["Mild-hybrid diesel", "4WD with terrain modes"],
         "name": "4x4 Mild Hybrid Diesel AT", "priceMaxLakh": 43.55, "priceMinLakh": 43.55},
        {"adds": ["Top trim", "Sportier trim, paddle shifters, GR badging",
                  "On-road Mumbai Rs 61.82 Lakh"],
         "name": "GR-S 4WD Diesel AT", "priceMaxLakh": 50.97, "priceMinLakh": 50.97}],
    "year": 2026,
}

revuelto = {
    "bodyType": "Supercar",
    "bootLitres": None,
    "brand": "Lamborghini",
    "colours": ["Arancio Borealis", "Bianco Icarus", "Bianco Monocerus",
                "Blu Astraeus", "Blu Eleos", "Giallo Auge", "Giallo Inti",
                "Grigio Keres", "Grigio Nimbus", "Marrone Alcestis",
                "Nero Helene", "Nero Noctis", "Rosso Anteros", "Rosso Mars",
                "Verde Lares", "Verde Mantis"],
    "dataSource": "CarWale",
    "dataStatus": "verified",
    "dimensions": {"heightMm": 1160, "lengthMm": 4947, "wheelbaseMm": 2779, "widthMm": 2266},
    "discontinued": False,
    "emiFrom": None,
    "emiNote": "Not listed on CarWale for the Revuelto — use the EMI calculator below.",
    "engine": {"displacementCc": 6498, "fuel": "Petrol", "powerBhp": 1001,
               "torqueNm": 725,
               "type": "6.5-litre naturally aspirated V12 + 3 electric motors (1001 bhp combined)"},
    "features": ["12.3-inch digital instrument cluster + 8.4-inch central touchscreen "
                 "+ 9.1-inch passenger display", "Amazon Alexa",
                 "Wireless Apple CarPlay / Android Auto",
                 "13 drive modes (Città / Strada / Sport / Corsa × Recharge / Hybrid / Performance)",
                 "Lamborghini Dinamica Veicolo Integrata (LDVI)", "Rear-wheel steering",
                 "Carbon-ceramic brakes", "Front-axle lift system",
                 "ADAS (adaptive cruise, lane departure warning)", "LED headlights",
                 "Dual-zone climate", "Leather/Alcantara interior"],
    "fuelTankLitres": 90,
    "generation": "Current flagship V12 hybrid",
    "groundClearanceMm": 107,
    "hotspots": [],
    "lastRecorded": False,
    "mileageKmpl": "~10 (ARAI, per other sources)",
    "name": "Lamborghini Revuelto",
    "notes": "Single Standard variant. Keep the two prices labelled separately "
             "(ex-showroom Rs 8.70 Cr vs on-road Mumbai Rs 10.91 Cr). "
             "Boot space is unsettled across sources (158 L vs 140 L) and is left out "
             "rather than guessed.",
    "packColour": "Arancio Borealis",
    "packStatus": "coming-soon",
    "performance": {"topSpeedKmph": 350, "zeroToHundred": 2.5},
    "priceExShowroom": {"maxLakh": 870, "minLakh": 870},
    "priceNote": "Rs 8.70 Crore is the average ex-showroom price; Rs 10.91 Crore is the "
                 "on-road Mumbai price — two different numbers, never one as the other.",
    "priceOnRoad": {"city": "Mumbai", "maxLakh": 1091, "minLakh": 1091},
    "seating": 2,
    "segment": "Supercar",
    "similar": ["porsche-911", "ford-mustang"],
    "slug": "lamborghini-revuelto",
    "specCategories": [
        {"items": [
            {"label": "Engine",
             "value": "6.5-litre naturally aspirated V12, 6498 cc, DOHC"},
            {"label": "Engine alone", "value": "814 bhp @ 9250 rpm"},
            {"label": "Combined output", "value": "1001 bhp (V12 + 3 electric motors)"},
            {"label": "Max torque", "value": "725 Nm @ 6750 rpm"},
            {"label": "Transmission",
             "value": "8-speed dual-clutch automatic (DCT), paddle shift; AWD"},
            {"label": "0–100 km/h", "value": "2.5 s (claimed)"},
            {"label": "Top speed", "value": "350 kmph"},
            {"label": "Mileage", "value": "~10 kmpl (ARAI, per other sources)"}],
         "name": "Engine & Performance"},
        {"items": [
            {"label": "Seating", "value": "2 seats"},
            {"label": "Ground clearance", "value": "~107 mm"},
            {"label": "Fuel tank", "value": "90 litres"},
            {"label": "Length × Width × Height", "value": "4947 × 2266 × 1160 mm"},
            {"label": "Wheelbase", "value": "2779 mm (Lamborghini official)"},
            {"label": "Kerb weight", "value": "1772 kg"}],
         "name": "Capacity & Dimensions"},
        {"items": [
            {"label": "Dynamics control", "value": "LDVI"},
            {"label": "Rear-wheel steering", "value": "Yes"},
            {"label": "Brakes", "value": "Carbon-ceramic"},
            {"label": "Front-axle lift", "value": "Yes"},
            {"label": "ADAS", "value": "Adaptive cruise, lane departure warning"},
            {"label": "Airbags", "value": "5 (per other sources; not Global NCAP tested)"}],
         "name": "Safety & Dynamics"}],
    "status": "current",
    "tagline": "A thousand and one horsepower. One spin.",
    "transmission": "8-speed dual-clutch automatic (DCT), paddle shift; AWD",
    "variants": [
        {"adds": ["6.5L V12 + 3 electric motors, 1001 bhp combined",
                  "8-speed DCT, AWD", "13 drive modes",
                  "Rear-wheel steering", "Carbon-ceramic brakes"],
         "name": "Standard", "priceMaxLakh": 870, "priceMinLakh": 870}],
    "year": 2025,
}

porsche = {
    "bodyType": "Supercar",
    "bootLitres": None,
    "brand": "Porsche",
    "colours": ["Carmine Red", "Cartagena Yellow Metallic", "Lugano Blue",
                "Slate Grey Neo", "Crayon", "White", "Black", "Guards Red",
                "Jet Black Metallic", "GT Silver Metallic"],
    "dataSource": "CarWale",
    "dataStatus": "verified",
    "dimensions": {"heightMm": 1322, "lengthMm": 4553, "wheelbaseMm": 2450, "widthMm": 1852},
    "discontinued": False,
    "emiFrom": 539517,
    "emiNote": "EMI for 5 years (CarWale comparison page).",
    "engine": {"displacementCc": 3996, "fuel": "Petrol", "powerBhp": 533,
               "torqueNm": 610, "type": "4.0-litre naturally aspirated flat-6"},
    "features": ["Sport Chrono package", "PASM sport suspension",
                 "Centre-lock wheels", "Sports exhaust system",
                 "Porsche Traction Management AWD", "Apple CarPlay"],
    "fuelTankLitres": 63,
    "generation": "992 generation (current)",
    "groundClearanceMm": None,
    "hotspots": [],
    "lastRecorded": False,
    "mileageKmpl": "10.5 (user-reported)",
    "name": "Porsche 911 Carrera 4 GTS",
    "notes": "Current 992 generation — matches CarWale's page (the earlier 991.2 "
             "mismatch is gone). Boot space not listed on CarWale.",
    "packColour": "Carmine Red",
    "packStatus": "coming-soon",
    "performance": {"topSpeedKmph": 312, "zeroToHundred": 3.0},
    "priceExShowroom": {"maxLakh": 334, "minLakh": 334},
    "priceNote": "Current 992 Carrera 4 GTS — Rs 3.34 Crore onwards. "
                 "This fixes the earlier generation mismatch: the car is now the "
                 "current 992, matching CarWale's page.",
    "priceOnRoad": {"city": "Mumbai", "maxLakh": 334, "minLakh": 334},
    "seating": 4,
    "segment": "Supercar",
    "similar": ["lamborghini-revuelto", "ford-mustang"],
    "slug": "porsche-911",
    "specCategories": [
        {"items": [
            {"label": "Engine", "value": "4.0-litre naturally aspirated flat-6, 3996 cc"},
            {"label": "Max power", "value": "533 bhp @ 6500 rpm"},
            {"label": "Max torque", "value": "610 Nm @ 6300 rpm"},
            {"label": "Transmission", "value": "8-speed PDK; AWD"},
            {"label": "0–100 km/h", "value": "3.0 s"},
            {"label": "Top speed", "value": "312 kmph"},
            {"label": "Mileage", "value": "10.5 kmpl (user-reported)"}],
         "name": "Engine & Performance"},
        {"items": [
            {"label": "Seating", "value": "4 seats"},
            {"label": "Doors", "value": "2"},
            {"label": "Fuel tank", "value": "63 litres"},
            {"label": "Length × Width × Height", "value": "4553 × 1852 × 1322 mm"},
            {"label": "Wheelbase", "value": "2450 mm"},
            {"label": "Tyres", "value": "245/35 R20 front, 315/30 R21 rear"}],
         "name": "Capacity & Dimensions"},
        {"items": [
            {"label": "Suspension", "value": "PASM sport suspension"},
            {"label": "Wheels", "value": "Centre-lock wheels"},
            {"label": "Exhaust", "value": "Sports exhaust system"},
            {"label": "AWD", "value": "Porsche Traction Management"}],
         "name": "Chassis"}],
    "status": "current",
    "tagline": "The everyday supercar, all the way round.",
    "transmission": "8-speed PDK; AWD",
    "variants": [
        {"adds": ["533 bhp naturally aspirated flat-6", "8-speed PDK, AWD",
                  "Sport Chrono package", "PASM sport suspension",
                  "Centre-lock wheels", "Sports exhaust"],
         "name": "Carrera 4 GTS (992)", "priceMaxLakh": 334, "priceMinLakh": 334}],
    "year": 2025,
}

mustang = {
    "bodyType": "Supercar",
    "bootLitres": 383,
    "brand": "Ford",
    "colours": ["Absolute Black", "Ingot Silver", "Oxford White", "Race Red",
                "Triple Yellow Tri-coat", "Magnetic"],
    "dataSource": "CarWale + CarTrade",
    "dataStatus": "verified",
    "dimensions": {"heightMm": 1391, "lengthMm": 4784, "wheelbaseMm": 2720, "widthMm": 2080},
    "discontinued": True,
    "emiFrom": 151290,
    "emiNote": "EMI from ₹1,51,290 (CarTrade).",
    "engine": {"displacementCc": 4951, "fuel": "Petrol", "powerBhp": 396,
               "torqueNm": 515, "type": "5.0-litre Ti-VCT V8"},
    "features": ["8 airbags", "SYNC 3 8-inch touchscreen with Apple CarPlay/Android Auto",
                 "Dual-zone climate control", "Launch control", "Line Lock",
                 "Track Apps", "Selectable drive modes (Normal/Sport/Track/Snow-Wet)",
                 "Rear-view camera", "Push-button start", "Leather seats",
                 "Heated/cooled front seats", "19-inch alloy wheels", "Cruise control"],
    "fuelTankLitres": 61,
    "generation": "6th generation S550 GT Fastback (2016–2020)",
    "groundClearanceMm": 137,
    "hotspots": [],
    "lastRecorded": True,
    "mileageKmpl": "7.9 (ARAI)",
    "name": "Ford Mustang GT Fastback",
    "notes": "Discontinued in India (last sold 2020). Figures are for the "
             "6th-generation S550 GT Fastback, the only Mustang ever sold new "
             "in India. Verify the 3D model's year/generation — if it is the "
             "7th-generation S650, do not use these figures.",
    "packColour": "Race Red",
    "packStatus": "coming-soon",
    "performance": {"topSpeedKmph": 250, "zeroToHundred": 4.8},
    "priceExShowroom": {"maxLakh": 74.61, "minLakh": 74.61},
    "priceNote": "Last recorded price (CarWale comparison / CarTrade). "
                 "Launch price July 2016: Rs 65 Lakh ex-showroom Delhi.",
    "priceOnRoad": {"city": "Mumbai", "maxLakh": None, "minLakh": None},
    "seating": 4,
    "segment": "Supercar",
    "similar": ["lamborghini-revuelto", "porsche-911"],
    "slug": "ford-mustang",
    "specCategories": [
        {"items": [
            {"label": "Engine", "value": "5.0-litre Ti-VCT V8, 4951 cc"},
            {"label": "Max power", "value": "396 bhp @ 6500 rpm"},
            {"label": "Max torque", "value": "515 Nm @ 4250 rpm"},
            {"label": "Transmission",
             "value": "6-speed automatic with paddle shifters, Sport mode; RWD"},
            {"label": "0–100 km/h", "value": "~4.8 s claimed"},
            {"label": "Top speed", "value": "250 kmph (electronically limited)"},
            {"label": "Mileage (ARAI)", "value": "7.9 kmpl"}],
         "name": "Engine & Performance"},
        {"items": [
            {"label": "Seating", "value": "4 seats (2+2)"},
            {"label": "Boot space", "value": "383 litres"},
            {"label": "Ground clearance", "value": "137 mm (unladen)"},
            {"label": "Fuel tank", "value": "60.9 litres"},
            {"label": "Length × Width × Height", "value": "4784 × 2080 × 1391 mm"},
            {"label": "Wheelbase", "value": "2720 mm"},
            {"label": "Kerb weight", "value": "1770 kg"}],
         "name": "Capacity & Dimensions"},
        {"items": [
            {"label": "Airbags", "value": "8"},
            {"label": "ABS with EBD", "value": "Yes"},
            {"label": "ESC", "value": "Yes"},
            {"label": "Traction control", "value": "Yes"},
            {"label": "Rear parking sensors + camera", "value": "Yes"},
            {"label": "Global NCAP", "value": "Not tested"}],
         "name": "Safety"}],
    "status": "discontinued",
    "tagline": "Five litres of V8 thunder.",
    "transmission": "6-speed automatic with paddle shifters; RWD",
    "variants": [
        {"adds": ["396 bhp V8", "6-speed automatic with paddle shifters",
                  "Launch control + Line Lock", "Track Apps"],
         "name": "GT Fastback 5.0L V8", "priceMaxLakh": 74.61, "priceMinLakh": 74.61}],
    "year": 2018,
}

data["cars"] = [thar, nexon, fortuner, revuelto, porsche, mustang]

with open(SRC, "w") as f:
    json.dump(data, f, indent=2, sort_keys=True)
    f.write("\n")

print("wrote", SRC)
print("cars:", [c["slug"] for c in data["cars"]])
