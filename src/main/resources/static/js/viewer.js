/* ==========================================================================
   Chakra3D — 360° frame-pack viewer (custom vanilla JS, no libraries)
   Pack layout: /packs/{slug}/manifest.json, /packs/{slug}/poster.webp,
   /packs/{slug}/rotate/0001.webp … 0144.webp
   Manifest shape: { slug, name, frames: 144, background, hotspots: [
     { id, title, text, points: [[x, y], …144…] } ] }
   Behaviour (model-viewer / CarDekho grammar):
   - Poster first; the pack loads only on demand (click / scroll into view).
   - Drag to scrub, auto-spin that stops on interaction, keyboard: ←/→ step,
     Home reset, Esc exit fullscreen, +/− zoom. Download/share current frame.
   - If the manifest 404s, the viewer stays in its "pack coming soon" state.
   Pack availability is checked first via /api/packs/{slug}/status, which
   answers 200 with {ready:false} for a car whose pack is not ready yet —
   so a "coming soon" car costs one clean request and no 404.
   ========================================================================== */
(function () {
  'use strict';

  var FRAME_COUNT = 144;
  var API_BASE = (window.CHAKRA_API_BASE || '').replace(/\/$/, '');

  function pad(n) { return String(n).padStart(4, '0'); }

  function initViewer(root, slug, car) {
    var stage = root.querySelector('[data-viewer-stage]');
    var posterEl = root.querySelector('[data-viewer-poster]');
    var posterWrap = root.querySelector('[data-viewer-poster-wrap]');
    var frameImg = root.querySelector('[data-viewer-frame]');
    var loadingEl = root.querySelector('[data-viewer-loading]');
    var loadingText = root.querySelector('[data-viewer-loading-text]');
    var loadingBar = root.querySelector('[data-viewer-loading-bar]');
    var frameLabel = root.querySelector('[data-viewer-frame-label]');
    var hintEl = root.querySelector('[data-viewer-hint]');
    var comingEl = root.querySelector('[data-viewer-coming]');
    var sheetEl = root.querySelector('[data-hotspot-sheet]');
    var sheetTitle = root.querySelector('[data-sheet-title]');
    var sheetText = root.querySelector('[data-sheet-text]');
    var scrub = root.querySelector('[data-viewer-scrub]');
    var zoomLabel = root.querySelector('[data-zoom-label]');
    var spinBtnEl = root.querySelector('[data-spin-toggle]');
    var dlBtnEl = root.querySelector('[data-download-frame]');

    /* Pack-dependent controls (Auto-spin, Download frame, scrub) start
       disabled: with no pack loaded yet they would silently do nothing,
       which reads as dead buttons. finishLoading() enables them once a
       pack is in. Zoom / fullscreen / share work without a pack and stay
       enabled. */
    function setPackControls(ready) {
      [spinBtnEl, dlBtnEl].forEach(function (b) {
        if (!b) return;
        b.disabled = !ready;
        if (ready) b.removeAttribute('title');
        else b.title = 'Available once the 360° pack is ready';
      });
      if (scrub) {
        scrub.disabled = !ready;
        if (ready) scrub.removeAttribute('title');
        else scrub.title = 'Available once the 360° pack is ready';
      }
    }
    setPackControls(false);

    var manifest = null;
    var frames = new Array(FRAME_COUNT + 1); // 1-based cache of Image objects
    var current = 1;
    var loaded = 0;
    var packReady = false;
    var packAttempted = false;
    var spinning = false;
    var spinTimer = null;
    var zoom = 1;
    var drag = null; // {x, startFrame}
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var previewDots = [];

    /* ---------- helpers ---------- */
    function frameUrl(i) { return API_BASE + '/packs/' + slug + '/rotate/' + pad(i) + '.webp'; }
    function setFrame(i, opts) {
      current = ((i - 1) % FRAME_COUNT + FRAME_COUNT) % FRAME_COUNT + 1;
      var img = frames[current];
      if (img && img.complete && img.naturalWidth) {
        frameImg.src = img.src;
        frameImg.hidden = false;
        if (posterEl) posterEl.style.opacity = '0';
      }
      if (frameLabel) frameLabel.textContent = 'Frame ' + pad(current) + ' / ' + FRAME_COUNT;
      if (scrub && scrub.value !== String(current)) scrub.value = String(current);
      positionHotspots();
    }
    function preloadAround(center, radius) {
      for (var d = 0; d <= radius; d++) {
        [center + d, center - d].forEach(function (raw) {
          var i = ((raw - 1) % FRAME_COUNT + FRAME_COUNT) % FRAME_COUNT + 1;
          loadFrame(i);
        });
      }
    }
    function loadFrame(i) {
      if (frames[i]) return frames[i];
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () { loaded++; updateProgress(); };
      img.onerror = function () { updateProgress(); };
      img.src = frameUrl(i);
      frames[i] = img;
      return img;
    }
    function updateProgress() {
      if (!loadingEl || packReady) return;
      var pct = Math.round((loaded / FRAME_COUNT) * 100);
      if (loadingBar) loadingBar.style.width = pct + '%';
      if (loadingText) loadingText.textContent = 'Loading 360° pack… ' + pct + '%';
      if (loaded >= FRAME_COUNT || (loaded >= 24 && frames[current] && frames[current].complete)) {
        finishLoading();
      }
    }
    function finishLoading() {
      packReady = true;
      setPackControls(true);
      if (loadingEl) loadingEl.hidden = true;
      removePreviewHotspots();
      stopPosterDrift();
      setFrame(current);
      preloadAround(current, FRAME_COUNT); // keep filling the cache in the background
      if (!reducedMotion) startSpin();
    }

    /* ---------- poster drift (subtle auto-rotate feel until a pack loads) ---------- */
    function startPosterDrift() {
      if (posterWrap && !reducedMotion) posterWrap.classList.add('poster-drift');
    }
    function stopPosterDrift() {
      if (posterWrap) posterWrap.classList.remove('poster-drift');
    }

    /* ---------- hotspots ---------- */
    function openSheet() {
      if (!sheetEl) return;
      if (window.ChakraMotion && window.ChakraMotion.sheet(sheetEl, true)) return;
      sheetEl.hidden = false;
    }
    function closeSheet() {
      if (!sheetEl || sheetEl.hidden) return;
      if (window.ChakraMotion && window.ChakraMotion.sheet(sheetEl, false)) return;
      sheetEl.hidden = true;
    }
    function buildHotspots() {
      if (!manifest || !manifest.hotspots) return;
      manifest.hotspots.forEach(function (hs, idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hotspot';
        btn.textContent = String(idx + 1);
        btn.setAttribute('aria-label', hs.title);
        btn.hidden = true;
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          stopSpinOnInteraction();
          sheetTitle.textContent = hs.title;
          sheetText.textContent = hs.text || '';
          var tag = sheetEl.querySelector('[data-sheet-tag]');
          if (tag) tag.hidden = true;
          openSheet();
        });
        btn.dataset.hotspotId = hs.id;
        stage.appendChild(btn);
      });
    }
    function positionHotspots() {
      if (!manifest || !manifest.hotspots) return;
      stage.querySelectorAll('.hotspot').forEach(function (btn) {
        var hs = null;
        for (var i = 0; i < manifest.hotspots.length; i++) {
          if (manifest.hotspots[i].id === btn.dataset.hotspotId) { hs = manifest.hotspots[i]; break; }
        }
        if (!hs || !hs.points || !hs.points[current - 1]) { btn.hidden = true; return; }
        var pt = hs.points[current - 1];
        if (pt == null) { btn.hidden = true; return; } // occluded on this frame
        btn.style.left = (pt[0] * 100) + '%';
        btn.style.top = (pt[1] * 100) + '%';
        btn.hidden = false;
      });
    }
    var closeBtn = root.querySelector('[data-sheet-close]');
    if (closeBtn) closeBtn.addEventListener('click', closeSheet);

    /* ---------- preview hotspots (coming-soon: feature callouts on the poster) ---------- */
    function buildPreviewHotspots() {
      if (!car || !car.hotspotPreview || !car.hotspotPreview.length) return;
      car.hotspotPreview.forEach(function (ph, idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hotspot hotspot-preview';
        btn.textContent = String(idx + 1);
        btn.setAttribute('aria-label', ph.title + ' (preview)');
        btn.style.left = (ph.x * 100) + '%';
        btn.style.top = (ph.y * 100) + '%';
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          stopSpinOnInteraction();
          sheetTitle.textContent = ph.title;
          sheetText.textContent = ph.text || '';
          var tag = sheetEl.querySelector('[data-sheet-tag]');
          if (tag) tag.hidden = false;
          openSheet();
        });
        stage.appendChild(btn);
        previewDots.push(btn);
      });
    }
    function removePreviewHotspots() {
      previewDots.forEach(function (b) { b.remove(); });
      previewDots = [];
    }

    /* ---------- auto-spin ---------- */
    function startSpin() {
      if (spinning || reducedMotion || !packReady) return;
      spinning = true;
      var last = performance.now();
      var tick = function (now) {
        if (!spinning) return;
        if (now - last >= 90) { // ~11 fps spin
          setFrame(current + 1);
          last = now;
        }
        spinTimer = requestAnimationFrame(tick);
      };
      spinTimer = requestAnimationFrame(tick);
      var spinBtn = root.querySelector('[data-spin-toggle]');
      if (spinBtn) { spinBtn.classList.add('active'); spinBtn.textContent = '❚❚ Pause spin'; }
    }
    function stopSpin() {
      spinning = false;
      if (spinTimer) cancelAnimationFrame(spinTimer);
      var spinBtn = root.querySelector('[data-spin-toggle]');
      if (spinBtn) { spinBtn.classList.remove('active'); spinBtn.textContent = '▶ Auto-spin'; }
    }
    function stopSpinOnInteraction() {
      if (spinning) stopSpin();
      if (hintEl) hintEl.style.display = 'none';
    }

    /* ---------- pack loading ---------- */
    function loadPack() {
      if (packAttempted) return;
      packAttempted = true;
      if (loadingEl) loadingEl.hidden = false;
      // Ask the backend first whether a pack exists: /api/packs/{slug}/status
      // answers 200 with {ready:false} for a car whose pack is not ready yet,
      // so a "coming soon" car costs one clean request and no 404. If the
      // status endpoint itself is unavailable (e.g. the frontend is served
      // statically without the backend), fall back to fetching the manifest
      // directly, as before.
      fetch(API_BASE + '/api/packs/' + slug + '/status')
        .then(function (res) {
          if (!res.ok) throw new Error('status check failed (' + res.status + ')');
          return res.json();
        })
        .then(function (status) {
          if (!status.ready) throw new Error('no pack yet');
          return fetch(API_BASE + '/packs/' + slug + '/manifest.json');
        })
        .catch(function (err) {
          if (err && err.message && err.message.indexOf('status check failed') === 0) {
            return fetch(API_BASE + '/packs/' + slug + '/manifest.json');
          }
          throw err;
        })
        .then(function (res) {
          if (!res.ok) throw new Error('no pack (' + res.status + ')');
          return res.json();
        })
        .then(function (m) {
          manifest = m;
          if (m.frames && m.frames !== FRAME_COUNT) FRAME_COUNT = m.frames;
          buildHotspots();
          // Preload the first frames around frame 1, then fill the rest.
          for (var i = 1; i <= 24; i++) loadFrame(i);
          setTimeout(function () { if (!packReady) finishLoading(); }, 4000); // don't hang forever
        })
        .catch(function () {
          // No pack yet — stay in the "coming soon" state, with preview
          // hotspot callouts on the poster so the viewer still teaches.
          if (loadingEl) loadingEl.hidden = true;
          if (comingEl) comingEl.hidden = false;
          buildPreviewHotspots();
          if (frameLabel) frameLabel.textContent = 'Pack coming soon';
          if (hintEl) hintEl.style.display = 'none';
        });
    }

    /* ---------- pointer drag + depth tilt ---------- */
    // Native image dragging must never start on the stage: a drag that
    // begins on the poster <img> fires dragstart, which cancels the
    // pointer stream (pointercancel) after the first move — so a drag
    // would advance ~5 frames and then die. draggable="false" on the
    // images (car-page.js) is the first layer; this is the second.
    stage.addEventListener('dragstart', function (e) { e.preventDefault(); });
    stage.addEventListener('pointerdown', function (e) {
      // Clicks on interactive elements inside the stage (hotspot dots,
      // the detail sheet and its close button, the pack button) must reach
      // those controls: starting a drag here calls setPointerCapture on
      // the stage, which retargets the click to the stage — so the dot's
      // click handler would never run and the sheet would never open.
      if (e.target.closest && e.target.closest('.hotspot-sheet, button, a, input, select, textarea')) return;
      stopPosterDrift(); // once the user grabs it, the drift stops
      if (!packReady) return;
      stopSpinOnInteraction();
      drag = { x: e.clientX, frame: current };
      stage.classList.add('dragging');
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', function (e) {
      if (drag) {
        var dx = e.clientX - drag.x;
        var step = Math.floor(dx / 6); // 6 px per frame
        if (step !== 0) {
          setFrame(drag.frame + step);
          preloadAround(current, 12);
        }
        return;
      }
      // Depth tilt: the stage leans toward the cursor (mouse only).
      if (!reducedMotion && e.pointerType !== 'touch' && e.pointerType !== 'pen') {
        var rect = stage.getBoundingClientRect();
        var nx = (e.clientX - rect.left) / rect.width - 0.5;
        var ny = (e.clientY - rect.top) / rect.height - 0.5;
        stage.style.transform = 'perspective(1100px) rotateX(' + (-ny * 5).toFixed(2) + 'deg) rotateY(' + (nx * 6).toFixed(2) + 'deg)';
      }
    });
    stage.addEventListener('pointerleave', function () {
      stage.style.transform = '';
    });
    function endDrag() { drag = null; stage.classList.remove('dragging'); }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    /* ---------- toolbar ---------- */
    var spinBtn = root.querySelector('[data-spin-toggle]');
    if (spinBtn) spinBtn.addEventListener('click', function () {
      if (!packReady) return;
      if (spinning) stopSpin(); else startSpin();
    });
    var fsBtn = root.querySelector('[data-fullscreen]');
    if (fsBtn) fsBtn.addEventListener('click', function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (root.requestFullscreen) root.requestFullscreen();
    });
    var zoomIn = root.querySelector('[data-zoom-in]');
    var zoomOut = root.querySelector('[data-zoom-out]');
    function applyZoom() {
      frameImg.style.transform = 'scale(' + zoom + ')';
      if (posterEl) posterEl.style.transform = 'scale(' + zoom + ')';
      if (zoomLabel) zoomLabel.textContent = zoom.toFixed(1) + '×';
    }
    if (zoomIn) zoomIn.addEventListener('click', function () { zoom = Math.min(3, +(zoom + 0.5).toFixed(1)); applyZoom(); });
    if (zoomOut) zoomOut.addEventListener('click', function () { zoom = Math.max(1, +(zoom - 0.5).toFixed(1)); applyZoom(); });

    var dlBtn = root.querySelector('[data-download-frame]');
    if (dlBtn) dlBtn.addEventListener('click', function () {
      if (!packReady) return;
      var a = document.createElement('a');
      a.href = frameUrl(current);
      a.download = slug + '-frame-' + pad(current) + '.webp';
      document.body.appendChild(a); a.click(); a.remove();
    });
    var shareBtn = root.querySelector('[data-share-frame]');
    if (shareBtn) shareBtn.addEventListener('click', function () {
      var url = location.origin + location.pathname + '?slug=' + slug + '&frame=' + current;
      var done = function () { shareBtn.textContent = '✓ Link copied'; setTimeout(function () { shareBtn.textContent = 'Share this angle'; }, 2000); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { prompt('Copy this link:', url); });
      } else { prompt('Copy this link:', url); }
    });

    if (scrub) scrub.addEventListener('input', function () {
      if (!packReady) return;
      stopSpinOnInteraction();
      setFrame(parseInt(scrub.value, 10));
      preloadAround(current, 12);
    });

    /* ---------- keyboard ---------- */
    root.setAttribute('tabindex', '0');
    root.addEventListener('keydown', function (e) {
      if (!packReady) return;
      if (e.key === 'ArrowRight') { stopSpinOnInteraction(); setFrame(current + 1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { stopSpinOnInteraction(); setFrame(current - 1); e.preventDefault(); }
      else if (e.key === 'Home') { stopSpinOnInteraction(); setFrame(1); e.preventDefault(); }
      else if (e.key === 'Escape' && document.fullscreenElement) { document.exitFullscreen(); }
      else if (e.key === '+' || e.key === '=') { zoom = Math.min(3, +(zoom + 0.5).toFixed(1)); applyZoom(); }
      else if (e.key === '-') { zoom = Math.max(1, +(zoom - 0.5).toFixed(1)); applyZoom(); }
    });

    /* ---------- load on demand ---------- */
    var loadBtn = root.querySelector('[data-load-pack]');
    if (loadBtn) loadBtn.addEventListener('click', function () {
      loadPack();
      loadBtn.style.display = 'none';
      if (comingEl) comingEl.hidden = true;
    });
    // Also auto-load when the viewer scrolls into view (lazy, like model-viewer).
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { loadPack(); io.disconnect(); }
        });
      }, { rootMargin: '200px' });
      io.observe(root);
    }

    // Deep-link to a frame: ?frame=42
    var params = new URLSearchParams(location.search);
    var deepFrame = parseInt(params.get('frame') || '', 10);
    if (deepFrame >= 1 && deepFrame <= FRAME_COUNT) {
      loadPack();
      var wait = setInterval(function () {
        if (packReady) { setFrame(deepFrame); clearInterval(wait); }
      }, 300);
    }

    // The poster drifts gently (auto-rotate feel) until a pack loads or
    // the user grabs the viewer.
    startPosterDrift();

    /* ---------- scroll-to-rotate (GSAP ScrollTrigger, if present) ---------- */
    function initScrollScrub() {
      if (!window.gsap || !window.ScrollTrigger) return;
      var chapter = document.querySelector('[data-scroll-scrub]');
      if (!chapter) return;
      var proxy = { frame: 1 };
      window.gsap.registerPlugin(window.ScrollTrigger);
      window.ScrollTrigger.create({
        trigger: chapter,
        start: 'top 70%',
        end: 'bottom 30%',
        scrub: true,
        onUpdate: function (self) {
          if (!packReady) return;
          stopSpin();
          setFrame(1 + Math.round(self.progress * (FRAME_COUNT - 1)));
        }
      });
      return proxy;
    }

    return {
      loadPack: loadPack,
      setFrame: setFrame,
      startSpin: startSpin,
      stopSpin: stopSpin,
      initScrollScrub: initScrollScrub,
      isReady: function () { return packReady; }
    };
  }

  window.ChakraViewer = { init: initViewer };
})();
