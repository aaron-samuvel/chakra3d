/* Chakra3D — Three.js hero scene + page transitions.
 *
 * Hero only: a slow-turning wireframe "chakra" wheel with a particle ring,
 * drawn on <canvas id="hero3d"> behind the homepage hero copy. The 360°
 * car viewer stays custom vanilla JS with the 144-frame packs — Three.js
 * never touches it.
 *
 * Robustness (the hero must SHOW 3D, never an empty black box):
 *  - Three.js loads from the vendored copy first (js/vendor/three.module.js,
 *    served from the site itself), then three CDNs in order (jsDelivr →
 *    unpkg → cdnjs), each attempt with a timeout; a failed import never
 *    throws. The site therefore has zero external requests when the local
 *    copy loads — it even renders with no network at all.
 *  - An inline SVG chakra wheel (.hero-fallback) is visible in the hero
 *    from the first paint. It is hidden only after the WebGL scene has
 *    actually rendered its first frame — so if WebGL or every CDN fails,
 *    the hero still shows a slowly rotating wheel.
 *  - Rendering pauses when the tab is hidden or the hero scrolls off-screen.
 *  - prefers-reduced-motion renders exactly one static frame, no loop.
 *  - If WebGL is unavailable or the CDN fails, the canvas hides and the
 *    site keeps working — nothing in this file may throw.
 */
(function () {
  'use strict';

  // Local copy first (vendored under js/vendor/), CDNs only as fallback.
  var SCRIPT_SRC = '';
  try { SCRIPT_SRC = (document.currentScript && document.currentScript.src) || ''; } catch (e) {}
  var LOCAL_THREE = SCRIPT_SRC
    ? new URL('vendor/three.module.js', SCRIPT_SRC).href
    : 'js/vendor/three.module.js';
  var THREE_URLS = [
    LOCAL_THREE,
    'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
    'https://unpkg.com/three@0.160.0/build/three.module.js',
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.module.js'
  ];
  var LOAD_TIMEOUT_MS = 8000;
  var ACCENT = 0xe0a63c;
  var reducedMotion = false;
  try {
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) { /* matchMedia unavailable — keep animating */ }

  var threePromise = null;

  function importWithTimeout(url, ms) {
    return Promise.race([
      import(url),
      new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error('load timeout: ' + url)); }, ms);
      })
    ]);
  }

  function loadThree() {
    if (!threePromise) {
      threePromise = (async function () {
        for (var i = 0; i < THREE_URLS.length; i++) {
          try {
            var m = await importWithTimeout(THREE_URLS[i], LOAD_TIMEOUT_MS);
            if (m) return m;
          } catch (e) { /* try the next CDN */ }
        }
        return null;
      })();
    }
    return threePromise;
  }

  function webglAvailable() {
    try {
      var c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch (e) {
      return false;
    }
  }

  /* The SVG fallback wheel: visible from first paint; hidden only once the
   * WebGL scene has provably rendered a frame. */
  function hideFallback() {
    var fb = document.querySelector('.hero-fallback');
    if (fb) fb.classList.add('hero-fallback-off');
  }
  function showFallback() {
    var fb = document.querySelector('.hero-fallback');
    if (fb) fb.classList.remove('hero-fallback-off');
  }

  /* ------------------------------------------------------------------ */
  /* Hero scene                                                          */
  /* ------------------------------------------------------------------ */
  function initHero(THREE) {
    var canvas = document.getElementById('hero3d');
    if (!canvas) return null;
    var hero = canvas.closest('.hero') || canvas.parentElement;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: false });
    } catch (e) {
      canvas.style.display = 'none';
      showFallback();
      return null;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.z = 9;

    // --- soft brass glow behind the wheel (canvas radial gradient) -----
    (function addGlow() {
      try {
        var gc = document.createElement('canvas');
        gc.width = 256; gc.height = 256;
        var g = gc.getContext('2d');
        var grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
        grad.addColorStop(0, 'rgba(224,166,60,0.34)');
        grad.addColorStop(0.55, 'rgba(224,166,60,0.10)');
        grad.addColorStop(1, 'rgba(224,166,60,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 256, 256);
        var tex = new THREE.CanvasTexture(gc);
        var glow = new THREE.Mesh(
          new THREE.PlaneGeometry(11, 11),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
        );
        glow.position.z = -2.2;
        scene.add(glow);
      } catch (e) { /* glow is decorative — never block the scene */ }
    })();

    // --- the chakra wheel: outer ring, spokes, hub (bold, unmistakable) -
    var wheel = new THREE.Group();
    var ringMat = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 1 });
    var ring = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.05, 12, 128), ringMat);
    wheel.add(ring);
    var meshRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.9, 0.03, 6, 96),
      new THREE.MeshBasicMaterial({ color: ACCENT, wireframe: true, transparent: true, opacity: 0.4 })
    );
    wheel.add(meshRing);
    var innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.035, 10, 96),
      new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.7 })
    );
    wheel.add(innerRing);
    var spokeMat = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.9 });
    for (var i = 0; i < 8; i++) {
      var spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.85, 0.06), spokeMat);
      spoke.rotation.z = (i * Math.PI) / 8;
      wheel.add(spoke);
    }
    var hub = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 24, 16),
      new THREE.MeshBasicMaterial({ color: ACCENT })
    );
    wheel.add(hub);
    scene.add(wheel);

    // --- particle ring (ambient dust around the wheel) ------------------
    function makeParticles(count, radiusMin, radiusMax, size, opacity) {
      var positions = new Float32Array(count * 3);
      for (var j = 0; j < count; j++) {
        var a = Math.random() * Math.PI * 2;
        var r = radiusMin + Math.random() * (radiusMax - radiusMin);
        positions[j * 3] = Math.cos(a) * r;
        positions[j * 3 + 1] = Math.sin(a) * r;
        positions[j * 3 + 2] = (Math.random() - 0.5) * 1.6;
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      var pts = new THREE.Points(geo, new THREE.PointsMaterial({
        color: ACCENT, size: size, transparent: true, opacity: opacity, sizeAttenuation: true
      }));
      scene.add(pts);
      return pts;
    }
    var dustNear = makeParticles(450, 3.4, 4.8, 0.055, 0.65);
    var dustFar = makeParticles(260, 5.0, 6.8, 0.04, 0.35);

    // --- layout: wheel sits right of the copy on wide screens ----------
    function layout() {
      var w = hero.clientWidth || window.innerWidth;
      var h = hero.clientHeight || 420;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      if (camera.aspect < 0.9) {          // narrow: centre it, smaller, dimmer
        wheel.position.set(0, 0.35, 0);
        wheel.scale.setScalar(0.72);
      } else if (camera.aspect < 1.4) {
        wheel.position.set(1.9, 0, 0);
        wheel.scale.setScalar(0.9);
      } else {
        wheel.position.set(2.6, 0, 0);
        wheel.scale.setScalar(1.05);
      }
    }
    layout();
    window.addEventListener('resize', layout);

    // --- mouse parallax (subtle tilt toward the cursor) -----------------
    var targetTiltX = 0, targetTiltY = 0;
    if (!reducedMotion) {
      hero.addEventListener('pointermove', function (ev) {
        var rect = hero.getBoundingClientRect();
        targetTiltY = ((ev.clientX - rect.left) / rect.width - 0.5) * 0.22;
        targetTiltX = -((ev.clientY - rect.top) / rect.height - 0.5) * 0.16;
      });
      hero.addEventListener('pointerleave', function () { targetTiltX = 0; targetTiltY = 0; });
    }

    var running = false;
    var rafId = 0;
    var clock = new THREE.Clock();
    var lastScroll = window.scrollY || 0;
    var firstFrameDone = false;

    function renderFrame() {
      var dt = Math.min(clock.getDelta(), 0.05);
      wheel.rotation.z += dt * 0.12;                 // slow spin
      meshRing.rotation.z -= dt * 0.05;
      dustNear.rotation.z -= dt * 0.02;
      dustFar.rotation.z += dt * 0.012;
      wheel.rotation.y += (targetTiltY - wheel.rotation.y) * 0.04;
      wheel.rotation.x += (targetTiltX - wheel.rotation.x) * 0.04;
      // Scroll-linked spin: the wheel turns a little as you scroll the hero.
      var scrolled = window.scrollY || 0;
      wheel.rotation.z += (scrolled - lastScroll) * 0.002;
      lastScroll = scrolled;
      renderer.render(scene, camera);
      if (!firstFrameDone) {
        firstFrameDone = true;
        hideFallback(); // WebGL has provably drawn — the SVG fallback can go.
      }
    }

    function loop() {
      if (!running) return;
      renderFrame();
      rafId = requestAnimationFrame(loop);
    }
    function start() {
      if (running || reducedMotion) return;
      running = true;
      clock.getDelta();
      rafId = requestAnimationFrame(loop);
    }
    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    }

    if (reducedMotion) {
      renderFrame(); // one static frame, no loop
    } else {
      start();
      // Pause when the hero is off-screen or the tab is hidden.
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          if (entries[0] && entries[0].isIntersecting) start(); else stop();
        }, { threshold: 0 }).observe(canvas);
      }
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) stop(); else start();
      });
    }
    return { renderer: renderer };
  }

  /* ------------------------------------------------------------------ */
  /* Page transitions: a spinning gold ring expands from the click point */
  /* ------------------------------------------------------------------ */
  function initTransitions(THREE) {
    var overlay = null;
    var wipeRenderer = null;
    var wipeScene = null;
    var wipeCamera = null;
    var wipeRing = null;
    var wipeVeil = null;
    var wiping = false;

    function buildOverlay(x, y) {
      overlay = document.createElement('canvas');
      overlay.className = 'wipe-canvas';
      overlay.setAttribute('aria-hidden', 'true');
      document.body.appendChild(overlay);
      try {
        wipeRenderer = new THREE.WebGLRenderer({ canvas: overlay, alpha: true, antialias: true });
      } catch (e) {
        overlay.remove();
        return false;
      }
      wipeRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      wipeRenderer.setSize(window.innerWidth, window.innerHeight, false);
      wipeScene = new THREE.Scene();
      wipeCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
      wipeCamera.position.z = 10;
      // Veil: a dark disc that fades in behind the ring.
      wipeVeil = new THREE.Mesh(
        new THREE.CircleGeometry(30, 48),
        new THREE.MeshBasicMaterial({ color: 0x0d0f12, transparent: true, opacity: 0 })
      );
      wipeVeil.position.z = -1;
      wipeScene.add(wipeVeil);
      wipeRing = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.045, 12, 128),
        new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.95 })
      );
      // Centre the ring on the click point (NDC).
      var ndcX = (x / window.innerWidth) * 2 - 1;
      var ndcY = -((y / window.innerHeight) * 2 - 1);
      var scale = wipeCamera.position.z * Math.tan(THREE.MathUtils.degToRad(30));
      wipeRing.position.set(ndcX * scale * wipeCamera.aspect, ndcY * scale, 0);
      wipeRing.scale.setScalar(0.05);
      wipeScene.add(wipeRing);
      return true;
    }

    function wipeTo(url, x, y) {
      if (wiping) return;
      wiping = true;
      if (!buildOverlay(x, y)) { window.location.href = url; return; }
      var start = performance.now();
      var duration = 480;
      var navigated = false;
      function frame(now) {
        var t = Math.min((now - start) / duration, 1);
        var eased = 1 - Math.pow(1 - t, 3);
        wipeRing.scale.setScalar(0.05 + eased * 14);
        wipeRing.rotation.z += 0.12;
        wipeVeil.material.opacity = eased * 0.72;
        wipeRenderer.render(wipeScene, wipeCamera);
        if (t < 1) {
          requestAnimationFrame(frame);
        } else if (!navigated) {
          navigated = true;
          window.location.href = url;
        }
      }
      requestAnimationFrame(frame);
      // Safety: never strand the user on a wiped page.
      setTimeout(function () {
        if (!navigated) { navigated = true; window.location.href = url; }
      }, 900);
    }

    document.addEventListener('click', function (ev) {
      if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || href.indexOf('mailto:') === 0 ||
          href.indexOf('tel:') === 0 || href.indexOf('javascript:') === 0 ||
          a.target === '_blank' || a.hasAttribute('download')) return;
      var url;
      try { url = new URL(href, window.location.href); } catch (e) { return; }
      if (url.origin !== window.location.origin) return; // external links: no wipe
      if (url.pathname === window.location.pathname && url.hash) return; // same-page anchor
      ev.preventDefault();
      if (reducedMotion) { window.location.href = url.href; return; }
      if (THREE) {
        wipeTo(url.href, ev.clientX, ev.clientY);
      } else {
        loadThree().then(function (mod) {
          if (mod) { THREE = mod; wipeTo(url.href, ev.clientX, ev.clientY); }
          else { window.location.href = url.href; }
        });
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Boot: hero first (homepage), transitions everywhere.                */
  /* ------------------------------------------------------------------ */
  function boot() {
    var hasHero = !!document.getElementById('hero3d');
    if (!hasHero) {
      // No hero on this page: transitions only, Three.js loads on first
      // navigation click (lazy) — nothing to do now.
      initTransitions(null);
      return;
    }
    if (!webglAvailable()) {
      var c = document.getElementById('hero3d');
      if (c) c.style.display = 'none';
      showFallback(); // WebGL unavailable: the SVG wheel is the hero.
      initTransitions(null);
      return;
    }
    loadThree().then(function (THREE) {
      if (!THREE) {
        var c2 = document.getElementById('hero3d');
        if (c2) c2.style.display = 'none';
        showFallback(); // every CDN failed: the SVG wheel is the hero.
        initTransitions(null);
        return;
      }
      initHero(THREE);
      initTransitions(THREE);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
