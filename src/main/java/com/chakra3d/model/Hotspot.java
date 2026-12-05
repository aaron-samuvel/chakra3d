package com.chakra3d.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

/**
 * One hotspot dot on the 360° viewer.
 * {@code points} has exactly one entry per frame (144): [x, y] in 0..1
 * relative coordinates, or {@code null} when the feature is occluded.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public class Hotspot {

    public String id;
    public String title;
    public String text;
    public List<List<Double>> points;
}
