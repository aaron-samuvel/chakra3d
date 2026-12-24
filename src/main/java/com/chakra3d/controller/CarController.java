package com.chakra3d.controller;

import com.chakra3d.model.Car;
import com.chakra3d.service.CarService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Car catalogue API.
 *
 *   GET /api/cars        → { site: {...}, cars: [...] }
 *   GET /api/cars/{slug} → one car, or 404
 */
@RestController
@RequestMapping("/api/cars")
public class CarController {

    private final CarService carService;

    public CarController(CarService carService) {
        this.carService = carService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> list() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("site", carService.siteInfo());
        body.put("cars", carService.findAll());
        // Catalogue changes only on deploy: 5-minute public cache.
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePublic())
                .body(body);
    }

    @GetMapping("/{slug}")
    public ResponseEntity<Car> get(@PathVariable String slug) {
        Car car = carService.findBySlug(slug);
        return car == null ? ResponseEntity.notFound().build() : ResponseEntity.ok(car);
    }
}
