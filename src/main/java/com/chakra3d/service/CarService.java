package com.chakra3d.service;

import com.chakra3d.model.Car;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.List;

/**
 * Loads the launch-car catalogue from {@code data/cars.json} on the classpath.
 * The same file is the frontend's static fallback (frontend/data/cars.json),
 * so the catalogue has exactly one source of truth.
 */
@Service
public class CarService {

    private static final Logger log = LoggerFactory.getLogger(CarService.class);
    private static final String CARS_JSON = "data/cars.json";

    private final List<Car> cars;
    private final JsonNode site;

    public CarService(ObjectMapper objectMapper) throws IOException {
        ClassPathResource resource = new ClassPathResource(CARS_JSON);
        try (InputStream in = resource.getInputStream()) {
            JsonNode root = objectMapper.readTree(in);
            this.cars = objectMapper.convertValue(
                    root.path("cars"),
                    objectMapper.getTypeFactory().constructCollectionType(List.class, Car.class));
            this.site = root.path("site");
        }
        log.info("Loaded {} cars from {}", cars.size(), CARS_JSON);
    }

    public List<Car> findAll() {
        return Collections.unmodifiableList(cars);
    }

    public Car findBySlug(String slug) {
        return cars.stream()
                .filter(c -> c.slug != null && c.slug.equalsIgnoreCase(slug))
                .findFirst()
                .orElse(null);
    }

    public JsonNode siteInfo() {
        return site;
    }
}
