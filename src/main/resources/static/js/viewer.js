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
    /* Crossfade layer: a second frame image stacked on the first. During
       auto-spin (and drag) it shows the NEXT frame at opacity = fractional
       part of the position, so 144 stills read as continuous motion at any
       refresh rate instead of ~24 visible steps/s. Created here so the
       markup stays untouched; exact frames hide it again. */
    var fadeImg = null;
    if (frameImg) {
      fadeImg = frameImg.cloneNode(false);
      fadeImg.removeAttribute('data-viewer-frame');
      fadeImg.setAttribute('aria-hidden', 'true');
      fadeImg.style.opacity = '0';
      fadeImg.hidden = true;
      frameImg.parentNode.insertBefore(fadeImg, frameImg.nextSibling);
    }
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
    var explodeBtnEl = root.querySelector('[data-explode-toggle]');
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
        else b.title = 'No pack yet';
      });
      if (scrub) {
        scrub.disabled = !ready;
        if (ready) scrub.removeAttribute('title');
        else scrub.title = 'No pack yet';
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
    var spinPos = 1; // fractional frame position while auto-spinning
    var spinLast = 0; // last rAF timestamp (ms) for elapsed-time advance
    var dragRaf = null; // pending rAF id for drag application
    var dragPending = null; // latest fractional drag target frame
    var zoom = 1;
    var drag = null; // {x, startFrame}
    /* Exploded view (packs with manifest.explode only): a short hero-angle
       sequence, frame 1 assembled → last frame fully exploded. The button
       stays hidden until the manifest proves the pack has one. */
    var explodeCount = 0;
    var explodeFrames = [];
    var explodeMode = false;
    var explodePos = 1; // fractional position 1..explodeCount
    var explodeAnim = null; // rAF id while playing forward/reverse
    var wasSpinning = false; // auto-spin state to restore after Assemble
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var previewDots = [];

    /* ---------- helpers ---------- */
    function frameUrl(i) { return API_BASE + '/packs/' + slug + '/rotate/' + pad(i) + '.webp'; }
    function wrapFrame(i) { return ((i - 1) % FRAME_COUNT + FRAME_COUNT) % FRAME_COUNT + 1; }
    function frameReady(i) {
      var img = frames[i];
      return !!(img && img.complete && img.naturalWidth);
    }
    function syncFrameUI() {
      if (frameLabel) frameLabel.textContent = 'Frame ' + pad(current) + ' / ' + FRAME_COUNT;
      if (scrub && scrub.value !== String(current)) scrub.value = String(current);
      positionHotspots();
    }
    /* Exact frame, no blend — keyboard, scrub, scroll, drag landing, pause. */
    function setFrame(i, opts) {
      current = wrapFrame(i);
      if (frameReady(current)) {
        frameImg.src = frames[current].src;
        frameImg.dataset.blendFrame = String(current);
        frameImg.hidden = false;
        if (posterEl) posterEl.style.opacity = '0';
      }
      if (fadeImg) { fadeImg.style.opacity = '0'; fadeImg.hidden = true; }
      syncFrameUI();
    }
    /* Blended frame for continuous motion: base = floor frame, crossfade
       layer = next frame at opacity = fractional part. `current` (and so
       the hotspot dots, scrub and download) tracks the NEAREST frame, so
       dots stay glued to the angle on screen. Falls back to the exact
       nearest frame until both neighbours are decoded. */
    function renderBlend(pos) {
      var p = pos;
      while (p >= FRAME_COUNT + 1) p -= FRAME_COUNT;
      while (p < 1) p += FRAME_COUNT;
      var floor = Math.floor(p);
      var frac = p - floor;
      var next = wrapFrame(floor + 1);
      var nearest = wrapFrame(Math.round(p));
      if (fadeImg && frameReady(floor) && frameReady(next)) {
        if (frameImg.dataset.blendFrame !== String(floor)) {
          frameImg.src = frames[floor].src;
          frameImg.dataset.blendFrame = String(floor);
        }
        if (fadeImg.dataset.blendFrame !== String(next)) {
          fadeImg.src = frames[next].src;
          fadeImg.dataset.blendFrame = String(next);
        }
        frameImg.hidden = false;
        fadeImg.hidden = false;
        fadeImg.style.opacity = frac.toFixed(3);
        if (posterEl) posterEl.style.opacity = '0';
      } else if (nearest !== current || (fadeImg && !fadeImg.hidden)) {
        setFrame(nearest);
        return;
      }
      if (nearest !== current) {
        current = nearest;
        syncFrameUI();
        preloadAround(current, 12);
      }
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
      if (loadingText) loadingText.textContent = pct + '%';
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

    /* ---------- hotspot sounds (real recordings, one per part) ----------
       Sounds are embedded as base64 in js/sounds-data.js (see SOUNDS.md
       for sources/licences) — the GitHub snapshot push rejects binary
       files, so no .mp3 ships in the repo. The module is dynamically
       imported ONLY on the first hotspot click, so it is never fetched on
       page load and the viewer stays fast; a click is a user gesture, so
       there is no autoplay block. The needed sound is decoded per click
       into a Blob URL and cached. Mapping is by hotspot id keyword, in
       priority order, so it works for every car, the preview dots and
       future packs. Parts with no natural sound get the subtle switch
       click; nothing gets a silly forced sound. */
    var SOUND_MAP = [
      [['exhaust', 'powertrain', 'engine', 'launch'], 'engine-rev.mp3'],
      [['horn'], 'horn.mp3'],
      [['tailgate', 'door'], 'door-close.mp3'],
      [['wheel'], 'tyre-roll.mp3'],
      [['camera'], 'camera-shutter.mp3'],
      [['seat'], 'seatbelt-click.mp3'],
      [['intake'], 'intake-whoosh.mp3'],
      [['audio', 'chime'], 'audio-chime.mp3'],
      [['light', 'headlight', 'touchscreen', 'screen', 'chrono', 'awd', 'steering', 'lift', 'terrain', 'brake', 'glass', 'canopy'], 'switch-click.mp3']
    ];
    var SOUND_DEFAULT = 'switch-click.mp3';
    var soundCache = {}; // file -> Audio (decoded once, reused)
    var soundDataPromise = null; // promise for the one dynamic import
    var currentSound = null;
    var soundMuted = false;
    try { soundMuted = localStorage.getItem('chakra3d-sound-muted') === '1'; } catch (e) { soundMuted = false; }
    function soundFileFor(id) {
      var s = String(id || '').toLowerCase();
      for (var i = 0; i < SOUND_MAP.length; i++) {
        var kws = SOUND_MAP[i][0];
        for (var j = 0; j < kws.length; j++) {
          if (s.indexOf(kws[j]) !== -1) return SOUND_MAP[i][1];
        }
      }
      return SOUND_DEFAULT;
    }
    function loadSoundData() {
      if (!soundDataPromise) {
        var url = 'js/sounds-data.js';
        try {
          var s = document.querySelector('script[src*="viewer.js"]');
          if (s && s.src) url = new URL('sounds-data.js', s.src).href;
        } catch (e) { /* fall back to the relative path */ }
        soundDataPromise = import(url);
      }
      return soundDataPromise;
    }
    function decodeSound(file, b64) {
      var bin = atob(b64);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var audio = new Audio();
      audio.preload = 'auto';
      audio.src = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
      audio.dataset.soundFile = file;
      return audio;
    }
    function playHotspotSound(id) {
      if (soundMuted) return;
      var file = soundFileFor(id);
      var cached = soundCache[file];
      if (cached) {
        try {
          if (currentSound && currentSound !== cached) currentSound.pause();
          currentSound = cached;
          cached.currentTime = 0;
          var p0 = cached.play();
          if (p0 && p0.catch) p0.catch(function () { /* autoplay policy: stay silent */ });
        } catch (e) { /* no audio support: stay silent */ }
        return;
      }
      loadSoundData().then(function (mod) {
        if (soundMuted) return; // muted while the module was loading
        var b64 = mod.SOUND_DATA && mod.SOUND_DATA[file];
        if (!b64) return;
        var audio = decodeSound(file, b64);
        soundCache[file] = audio;
        try {
          if (currentSound && currentSound !== audio) currentSound.pause();
          currentSound = audio;
          var p = audio.play();
          if (p && p.catch) p.catch(function () { /* autoplay policy or load error: stay silent */ });
        } catch (e) { /* no audio support: stay silent */ }
      }).catch(function () { /* module failed to load: stay silent */ });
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
          playHotspotSound(hs.id);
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
        if (explodeMode) { btn.hidden = true; return; }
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
          playHotspotSound(ph.id);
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

    /* ---------- auto-spin ----------
       Driven by requestAnimationFrame with a fractional frame position
       advanced from elapsed time (constant angular speed, one revolution
       in ~6 s ≈ 24 frames/s). No fps cap: every display refresh renders
       the crossfade for the exact fractional position, so motion is
       continuous at 60/120/144/240 Hz. Hotspots track the nearest frame,
       so dots stay glued to the image. */
    var SPIN_SECONDS_PER_REV = 6;
    function startSpin() {
      if (spinning || reducedMotion || !packReady) return;
      spinning = true;
      spinPos = current;
      spinLast = performance.now();
      var framesPerMs = FRAME_COUNT / (SPIN_SECONDS_PER_REV * 1000);
      var tick = function (now) {
        if (!spinning) return;
        var dt = now - spinLast;
        spinLast = now;
        if (dt > 100) dt = 100; // tab was hidden / long stall: don't jump
        spinPos += dt * framesPerMs;
        if (spinPos >= FRAME_COUNT + 1) spinPos -= FRAME_COUNT;
        renderBlend(spinPos);
        spinTimer = requestAnimationFrame(tick);
      };
      spinTimer = requestAnimationFrame(tick);
      var spinBtn = root.querySelector('[data-spin-toggle]');
      if (spinBtn) { spinBtn.classList.add('active'); spinBtn.textContent = '❚❚ Pause'; }
    }
    function stopSpin() {
      var wasSpinning = spinning;
      spinning = false;
      if (spinTimer) cancelAnimationFrame(spinTimer);
      spinTimer = null;
      if (wasSpinning && packReady) setFrame(current); // land exact, no frozen blend
      var spinBtn = root.querySelector('[data-spin-toggle]');
      if (spinBtn) { spinBtn.classList.remove('active'); spinBtn.textContent = '▶ Spin'; }
    }
    function stopSpinOnInteraction() {
      if (spinning) stopSpin();
      if (hintEl) hintEl.style.display = 'none';
    }

    /* ---------- exploded view ----------
       Same crossfade grammar as the spin: fractional position, base frame
       + next frame at opacity = fraction. Drag and the scrub slider scrub
       it; the toolbar button plays forward (Explode) / reverse (Assemble).
       Hotspot dots hide for the whole mode; leaving restores the exact
       spin frame, hotspots and the previous auto-spin state. */
    function explodeUrl(i) { return API_BASE + '/packs/' + slug + '/explode/' + pad(i) + '.webp'; }
    function loadExplodeFrame(i) {
      if (explodeFrames[i]) return explodeFrames[i];
      var img = new Image();
      img.decoding = 'async';
      img.src = explodeUrl(i);
      explodeFrames[i] = img;
      return img;
    }
    function preloadExplode() {
      for (var i = 1; i <= explodeCount; i++) loadExplodeFrame(i);
    }
    function explodeReady(i) {
      var img = explodeFrames[i];
      return !!(img && img.complete && img.naturalWidth);
    }
    function syncExplodeUI() {
      var nearest = Math.max(1, Math.min(explodeCount, Math.round(explodePos)));
      if (frameLabel) frameLabel.textContent = 'Explode ' + pad(nearest) + ' / ' + explodeCount;
      if (scrub && scrub.value !== String(nearest)) scrub.value = String(nearest);
    }
    function renderExplode(pos) {
      explodePos = Math.max(1, Math.min(explodeCount, pos));
      var floor = Math.min(explodeCount - 1, Math.floor(explodePos));
      var frac = explodePos - floor;
      if (explodePos >= explodeCount) { floor = explodeCount; frac = 0; }
      var next = Math.min(explodeCount, floor + 1);
      if (fadeImg && frac > 0 && explodeReady(floor) && explodeReady(next)) {
        if (frameImg.dataset.blendFrame !== 'x' + floor) {
          frameImg.src = explodeFrames[floor].src;
          frameImg.dataset.blendFrame = 'x' + floor;
        }
        if (fadeImg.dataset.blendFrame !== 'x' + next) {
          fadeImg.src = explodeFrames[next].src;
          fadeImg.dataset.blendFrame = 'x' + next;
        }
        frameImg.hidden = false;
        fadeImg.hidden = false;
        fadeImg.style.opacity = frac.toFixed(3);
        if (posterEl) posterEl.style.opacity = '0';
      } else {
        var nearest = Math.round(explodePos);
        if (explodeReady(nearest)) {
          if (frameImg.dataset.blendFrame !== 'x' + nearest) {
            frameImg.src = explodeFrames[nearest].src;
            frameImg.dataset.blendFrame = 'x' + nearest;
          }
          frameImg.hidden = false;
          if (posterEl) posterEl.style.opacity = '0';
        }
        if (fadeImg) { fadeImg.style.opacity = '0'; fadeImg.hidden = true; }
      }
      syncExplodeUI();
    }
    function stopExplodeAnim() {
      if (explodeAnim) cancelAnimationFrame(explodeAnim);
      explodeAnim = null;
    }
    function animateExplode(target, done) {
      stopExplodeAnim();
      if (reducedMotion) { renderExplode(target); if (done) done(); return; }
      var from = explodePos;
      var start = performance.now();
      var duration = Math.max(300, Math.abs(target - from) / explodeCount * 2600);
      var tick = function (now) {
        var t = Math.min(1, (now - start) / duration);
        var ease = t * t * (3 - 2 * t); // smoothstep, matches the render ease
        renderExplode(from + (target - from) * ease);
        if (t < 1) { explodeAnim = requestAnimationFrame(tick); }
        else { explodeAnim = null; renderExplode(target); if (done) done(); }
      };
      explodeAnim = requestAnimationFrame(tick);
    }
    function enterExplode(instant) {
      if (!explodeCount || explodeMode || !packReady) return;
      wasSpinning = spinning;
      stopSpin();
      closeSheet();
      explodeMode = true;
      explodePos = 1;
      preloadExplode();
      if (explodeBtnEl) { explodeBtnEl.textContent = 'Assemble'; explodeBtnEl.classList.add('active'); }
      if (scrub) { scrub.max = String(explodeCount); scrub.value = '1'; scrub.setAttribute('aria-label', 'Explode scrubber'); }
      if (hintEl) { hintEl.textContent = 'Drag to scrub'; hintEl.style.display = ''; }
      positionHotspots(); // hides every dot in explode mode
      if (instant) renderExplode(explodeCount);
      else animateExplode(explodeCount);
    }
    function exitExplode() {
      if (!explodeMode) return;
      animateExplode(1, function () {
        explodeMode = false;
        if (explodeBtnEl) { explodeBtnEl.textContent = 'Explode'; explodeBtnEl.classList.remove('active'); }
        if (scrub) { scrub.max = String(FRAME_COUNT); scrub.setAttribute('aria-label', 'Frame scrubber'); }
        if (hintEl) hintEl.textContent = 'Drag to spin';
        setFrame(current); // exact spin frame back, hotspots repositioned
        if (wasSpinning && !reducedMotion) startSpin();
        wasSpinning = false;
      });
    }
    if (explodeBtnEl) {
      explodeBtnEl.addEventListener('pointerenter', preloadExplode);
      explodeBtnEl.addEventListener('focus', preloadExplode);
      explodeBtnEl.addEventListener('click', function () {
        if (explodeMode) exitExplode(); else enterExplode(false);
      });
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
          if (m.explode && m.explode.frames > 1) {
            explodeCount = m.explode.frames;
            explodeFrames = new Array(explodeCount + 1);
            if (explodeBtnEl) explodeBtnEl.hidden = false;
          }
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
          if (frameLabel) frameLabel.textContent = '360° soon';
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
      if (explodeMode) {
        stopExplodeAnim();
        drag = { x: e.clientX, frame: explodePos, explode: true };
        stage.classList.add('dragging');
        stage.setPointerCapture(e.pointerId);
        return;
      }
      stopSpinOnInteraction();
      drag = { x: e.clientX, frame: current };
      stage.classList.add('dragging');
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', function (e) {
      if (drag) {
        // rAF-throttled scrubbing: record the latest fractional target and
        // render its crossfade once per display refresh, however many
        // pointermove events arrive in between. Release lands exact.
        dragPending = drag.frame + (e.clientX - drag.x) / 6; // 6 px per frame
        if (!dragRaf) {
          dragRaf = requestAnimationFrame(function () {
            dragRaf = null;
            if (dragPending == null) return;
            if (drag && drag.explode) renderExplode(dragPending);
            else renderBlend(dragPending);
          });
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
    function endDrag() {
      // Land exactly on the final drag position, then stop.
      if (dragRaf) { cancelAnimationFrame(dragRaf); dragRaf = null; }
      if (drag && dragPending != null) {
        if (drag.explode) renderExplode(Math.round(dragPending));
        else setFrame(Math.round(dragPending)); // exact landing, blend cleared
      }
      drag = null;
      dragPending = null;
      stage.classList.remove('dragging');
    }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    /* ---------- toolbar ---------- */
    var spinBtn = root.querySelector('[data-spin-toggle]');
    if (spinBtn) spinBtn.addEventListener('click', function () {
      if (!packReady || explodeMode) return;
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
      if (fadeImg) fadeImg.style.transform = 'scale(' + zoom + ')';
      if (posterEl) posterEl.style.transform = 'scale(' + zoom + ')';
      if (zoomLabel) zoomLabel.textContent = zoom.toFixed(1) + '×';
    }
    if (zoomIn) zoomIn.addEventListener('click', function () { zoom = Math.min(3, +(zoom + 0.5).toFixed(1)); applyZoom(); });
    if (zoomOut) zoomOut.addEventListener('click', function () { zoom = Math.max(1, +(zoom - 0.5).toFixed(1)); applyZoom(); });

    var dlBtn = root.querySelector('[data-download-frame]');
    if (dlBtn) dlBtn.addEventListener('click', function () {
      if (!packReady) return;
      var a = document.createElement('a');
      if (explodeMode) {
        var ef = Math.max(1, Math.min(explodeCount, Math.round(explodePos)));
        a.href = explodeUrl(ef);
        a.download = slug + '-explode-' + pad(ef) + '.webp';
      } else {
        a.href = frameUrl(current);
        a.download = slug + '-frame-' + pad(current) + '.webp';
      }
      document.body.appendChild(a); a.click(); a.remove();
    });
    var shareBtn = root.querySelector('[data-share-frame]');
    if (shareBtn) shareBtn.addEventListener('click', function () {
      var url = location.origin + location.pathname + '?slug=' + slug + '&frame=' + current;
      var done = function () { shareBtn.textContent = '✓ Copied'; setTimeout(function () { shareBtn.textContent = 'Share'; }, 2000); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { prompt('Link:', url); });
      } else { prompt('Link:', url); }
    });

    /* Sound toggle: works with or without a pack (preview dots play sounds
       too), and the choice is remembered in localStorage. */
    var soundBtn = root.querySelector('[data-sound-toggle]');
    function applySoundState() {
      if (!soundBtn) return;
      soundBtn.textContent = soundMuted ? '🔇' : '🔊';
      soundBtn.classList.toggle('muted', soundMuted);
      soundBtn.setAttribute('aria-pressed', String(!soundMuted));
    }
    if (soundBtn) {
      applySoundState();
      soundBtn.addEventListener('click', function () {
        soundMuted = !soundMuted;
        try { localStorage.setItem('chakra3d-sound-muted', soundMuted ? '1' : '0'); } catch (e) {}
        if (soundMuted && currentSound) { try { currentSound.pause(); } catch (e) {} }
        applySoundState();
      });
    }

    /* Read-only debug handle for the hotspot sounds (used by automated
       checks to confirm the right file is playing; it changes nothing
       on the page). */
    window.ChakraViewerSounds = {
      muted: function () { return soundMuted; },
      playing: function () {
        if (!currentSound) return null;
        return { file: (currentSound.dataset && currentSound.dataset.soundFile) || null, src: currentSound.currentSrc || currentSound.src, paused: currentSound.paused, readyState: currentSound.readyState, currentTime: currentSound.currentTime };
      }
    };

    if (scrub) scrub.addEventListener('input', function () {
      if (!packReady) return;
      if (explodeMode) { stopExplodeAnim(); renderExplode(parseInt(scrub.value, 10)); return; }
      stopSpinOnInteraction();
      setFrame(parseInt(scrub.value, 10));
      preloadAround(current, 12);
    });

    /* ---------- keyboard ---------- */
    root.setAttribute('tabindex', '0');
    root.addEventListener('keydown', function (e) {
      if (!packReady) return;
      if (explodeMode && (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End')) {
        stopExplodeAnim();
        if (e.key === 'ArrowRight') renderExplode(Math.round(explodePos) + 1);
        else if (e.key === 'ArrowLeft') renderExplode(Math.round(explodePos) - 1);
        else if (e.key === 'Home') renderExplode(1);
        else renderExplode(explodeCount);
        e.preventDefault();
      }
      else if (e.key === 'ArrowRight') { stopSpinOnInteraction(); setFrame(current + 1); e.preventDefault(); }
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
    // Deep-link to the exploded view: ?explode=1
    if (params.get('explode')) {
      loadPack();
      var waitExplode = setInterval(function () {
        if (packReady && explodeCount) { enterExplode(true); clearInterval(waitExplode); }
        else if (packReady) { clearInterval(waitExplode); } // pack has no explode
      }, 300);
      setTimeout(function () { clearInterval(waitExplode); }, 30000);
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
          if (!packReady || explodeMode) return;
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
      isReady: function () { return packReady; },
      isSpinning: function () { return spinning; },
      currentFrame: function () { return current; },
      isExploded: function () { return explodeMode; },
      explodeFrame: function () { return Math.round(explodePos); },
      hasExplode: function () { return explodeCount > 0; }
    };
  }

  window.ChakraViewer = { init: initViewer };
})();
