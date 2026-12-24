package com.chakra3d.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.Arrays;
import java.util.concurrent.TimeUnit;

/**
 * CORS + static-resource cache policy.
 *
 * CORS: the frontend is served by this same backend in the default setup,
 * but it can also live on Vercel (or anywhere) while the API stays on
 * Render. Allowed origins come from CORS_ALLOWED_ORIGINS (comma-separated);
 * "*" is the local-dev default. Set the real origin in production.
 *
 * Cache: pack frames are immutable once rendered (1 year, public). HTML and
 * other static files keep Spring Boot's default (no aggressive caching).
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final String[] allowedOrigins;

    public WebConfig(@Value("${chakra.cors.allowed-origins:*}") String allowedOrigins) {
        this.allowedOrigins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toArray(String[]::new);
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOriginPatterns(allowedOrigins)
                .allowedMethods("GET", "HEAD", "OPTIONS")
                .maxAge(3600);
        registry.addMapping("/packs/**")
                .allowedOriginPatterns(allowedOrigins)
                .allowedMethods("GET", "HEAD", "OPTIONS")
                .maxAge(3600);
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // Pack frames/posters served as plain static files (when no controller
        // matches) get the same long cache as the controller-served ones.
        registry.addResourceHandler("/packs/**")
                .addResourceLocations("classpath:/static/packs/")
                .setCacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable());
        // Real-render homepage posters: immutable renders, cache for a year.
        registry.addResourceHandler("/assets/posters/*.webp")
                .addResourceLocations("classpath:/static/assets/posters/")
                .setCacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable());
        // SVG fallback posters change rarely: 30 days.
        registry.addResourceHandler("/assets/posters/*.svg")
                .addResourceLocations("classpath:/static/assets/posters/")
                .setCacheControl(CacheControl.maxAge(30, TimeUnit.DAYS).cachePublic());
        // CSS/JS filenames are not versioned, so revalidate every visit
        // (cheap 304 via Last-Modified) instead of serving stale code
        // after a deploy. HTML keeps the default no-aggressive-cache.
        registry.addResourceHandler("/css/**")
                .addResourceLocations("classpath:/static/css/")
                .setCacheControl(CacheControl.noCache().cachePublic());
        registry.addResourceHandler("/js/**")
                .addResourceLocations("classpath:/static/js/")
                .setCacheControl(CacheControl.noCache().cachePublic());
        registry.addResourceHandler("/data/**")
                .addResourceLocations("classpath:/static/data/")
                .setCacheControl(CacheControl.noCache().cachePublic());
    }
}
