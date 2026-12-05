package com.chakra3d;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Chakra3D — 360° frame-pack car showcase.
 *
 * Serves the static frontend (src/main/resources/static/) and the REST API:
 *   GET /api/cars            — all launch cars
 *   GET /api/cars/{slug}     — one car
 *   GET /api/packs/{slug}/status — whether a 144-frame pack is available
 *   GET /packs/{slug}/...    — pack files (manifest, poster, rotate frames)
 *   GET /actuator/health     — Render health check
 *
 * Configuration is environment-driven; see application.properties.
 */
@SpringBootApplication
public class Chakra3dApplication {

    private static final Logger log = LoggerFactory.getLogger(Chakra3dApplication.class);

    public static void main(String[] args) {
        SpringApplication.run(Chakra3dApplication.class, args);
        log.info("Chakra3D started — frontend at / , API at /api/cars, health at /actuator/health");
    }
}
