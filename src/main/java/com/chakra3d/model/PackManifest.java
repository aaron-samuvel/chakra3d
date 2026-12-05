package com.chakra3d.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

/**
 * A 144-frame pack manifest — the same shape as the Any3D packs.
 * Lives at packs/{slug}/manifest.json next to poster.webp and rotate/*.webp.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public class PackManifest {

    /** URL slug of the car, e.g. "mahindra-thar". */
    public String slug;
    /** Display name, e.g. "Mahindra Thar". */
    public String name;
    /** Frame count — always 144 for Chakra3D packs. */
    public int frames = 144;
    /** Background hex measured from frame edges, e.g. "#45474b". */
    public String background;
    /** Colour the pack was rendered in. */
    public String colour;
    /** Hotspot dots. Each has exactly `frames` projected points; a null
     *  point means the feature is occluded (facing away) on that frame. */
    public List<Hotspot> hotspots;
    /** Optional credit for the 3D model author (CC-BY attribution). */
    public String modelCredit;
}
