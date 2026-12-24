package com.chakra3d.controller;

import com.chakra3d.model.PackManifest;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Serves 144-frame packs and reports pack availability.
 *
 * Pack resolution order:
 *   1. {@code PACK_DIR} env var (filesystem) — for servers with a volume.
 *   2. Classpath {@code static/packs/} — packs shipped inside the jar.
 *
 *   GET /api/packs/{slug}/status  → { slug, ready, frames, poster, background }
 *   GET /packs/{slug}/manifest.json
 *   GET /packs/{slug}/poster.webp
 *   GET /packs/{slug}/rotate/0001.webp … 0144.webp
 *
 * Pack files are immutable once rendered, so they are served with a
 * 1-year public cache. Manifests are served with no-cache so a newly
 * dropped pack is picked up immediately.
 */
@RestController
public class PackController {

    private static final Logger log = LoggerFactory.getLogger(PackController.class);

    private final String packsDir;
    private final ObjectMapper objectMapper;

    public PackController(
            @Value("${chakra.packs.dir:}") String packsDir,
            ObjectMapper objectMapper) {
        this.packsDir = packsDir == null ? "" : packsDir.trim();
        this.objectMapper = objectMapper;
    }

    @GetMapping("/api/packs/{slug}/status")
    public ResponseEntity<Map<String, Object>> status(@PathVariable String slug) {
        Resource manifest = resolve(slug, "manifest.json");
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("slug", slug);
        if (manifest == null || !manifest.exists()) {
            body.put("ready", false);
            return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(body);
        }
        try {
            PackManifest m = objectMapper.readValue(manifest.getInputStream(), PackManifest.class);
            body.put("ready", true);
            body.put("frames", m.frames);
            body.put("background", m.background);
            body.put("colour", m.colour);
            body.put("poster", resolve(slug, "poster.webp") != null);
            body.put("hotspots", m.hotspots == null ? 0 : m.hotspots.size());
            body.put("explodeFrames", m.explode == null ? 0 : m.explode.frames);
        } catch (IOException e) {
            log.warn("Pack {} has an unreadable manifest: {}", slug, e.getMessage());
            body.put("ready", false);
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(body);
    }

    @GetMapping("/packs/{slug}/manifest.json")
    public ResponseEntity<Resource> manifest(@PathVariable String slug) {
        Resource r = resolve(slug, "manifest.json");
        if (r == null || !r.exists()) return ResponseEntity.notFound().build();
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .cacheControl(CacheControl.noCache())
                .body(r);
    }

    @GetMapping("/packs/{slug}/poster.webp")
    public ResponseEntity<Resource> poster(@PathVariable String slug) {
        Resource r = resolve(slug, "poster.webp");
        if (r == null || !r.exists()) return ResponseEntity.notFound().build();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("image/webp"))
                .cacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable())
                .body(r);
    }

    @GetMapping("/packs/{slug}/rotate/{file}")
    public ResponseEntity<Resource> frame(
            @PathVariable String slug,
            @PathVariable String file,
            HttpServletRequest request) {
        return frameFile(slug, "rotate", file);
    }

    @GetMapping("/packs/{slug}/explode/{file}")
    public ResponseEntity<Resource> explodeFrame(
            @PathVariable String slug,
            @PathVariable String file,
            HttpServletRequest request) {
        return frameFile(slug, "explode", file);
    }

    private ResponseEntity<Resource> frameFile(String slug, String folder, String file) {
        // Reject anything that is not a frame filename (path traversal guard).
        if (!file.matches("\\d{4}\\.webp")) return ResponseEntity.notFound().build();
        Resource r = resolve(slug, folder + "/" + file);
        if (r == null || !r.exists()) return ResponseEntity.notFound().build();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("image/webp"))
                .cacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable())
                .body(r);
    }

    /**
     * Resolve a file inside a pack. Filesystem PACK_DIR wins; otherwise the
     * classpath copy shipped in the jar (static/packs/...).
     */
    private Resource resolve(String slug, String relativePath) {
        if (!slug.matches("[a-z0-9-]+")) return null;
        if (relativePath.contains("..")) return null;
        if (!packsDir.isEmpty()) {
            Resource fs = new FileSystemResource(packsDir + "/" + slug + "/" + relativePath);
            if (fs.exists()) return fs;
        }
        ClassPathResource cp = new ClassPathResource("static/packs/" + slug + "/" + relativePath);
        return cp.exists() ? cp : null;
    }
}
