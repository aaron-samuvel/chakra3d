package com.chakra3d.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

/**
 * One launch car. Mirrors frontend/data/cars.json — the file is the single
 * source of truth; the backend loads it at startup and the frontend reads it
 * through /api/cars (with a static fallback to data/cars.json).
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public class Car {

    public String slug;
    public String name;
    public String brand;
    public String segment;          // "Indian" | "Supercar"
    public String bodyType;         // SUV | Hatchback | Supercar
    public String tagline;
    public int year;
    public String generation;
    public String status;           // current | discontinued
    public boolean discontinued;
    public boolean lastRecorded;
    public String packStatus;       // ready | coming-soon
    public String packColour;
    public String dataSource;
    public String dataStatus;       // verified | indicative

    public Price priceExShowroom;
    public Price priceOnRoad;
    public String priceNote;
    public Integer emiFrom;
    public String emiNote;
    public String notes;

    public Engine engine;
    public String transmission;
    public String mileageKmpl;
    public Integer seating;
    public Integer bootLitres;
    public Integer groundClearanceMm;
    public Integer fuelTankLitres;
    public Dimensions dimensions;
    public Performance performance;
    public List<String> colours;
    public List<Variant> variants;
    public List<String> features;
    public List<SpecCategory> specCategories;
    public List<String> similar;
    public List<HotspotPreview> hotspotPreview; // feature callouts shown on the poster until the 144-frame pack exists

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class HotspotPreview {
        public String id;
        public String title;
        public String text;
        public Double x; // fraction of stage width (0–1)
        public Double y; // fraction of stage height (0–1)
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class Price {
        public Double minLakh;
        public Double maxLakh;
        public String city;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class Engine {
        public String type;
        public Integer displacementCc;
        public Integer powerBhp;
        public Integer torqueNm;
        public String fuel;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class Dimensions {
        public Integer lengthMm;
        public Integer widthMm;
        public Integer heightMm;
        public Integer wheelbaseMm;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class Performance {
        @JsonProperty("zeroToHundred")
        public Double zeroToHundred;
        public Integer topSpeedKmph;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class Variant {
        public String name;
        public Double priceMinLakh;
        public Double priceMaxLakh;
        public List<String> adds;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class SpecCategory {
        public String name;
        public List<SpecItem> items;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class SpecItem {
        public String label;
        public String value;
    }
}
