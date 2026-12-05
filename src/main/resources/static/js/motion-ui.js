/* ==========================================================================
   Chakra3D — Motion (motion.dev) UI transitions, vanilla JS.
   Framer Motion is React-only, so this site uses Motion — the vanilla-JS
   library from the same team (motion.dev), same spring physics, same feel.
   Loaded from the vendored copy first (js/vendor/motion.js, served from
   the site itself), CDN (jsDelivr, unpkg fallback) only if the local copy
   fails; everything here is purely additive — if Motion never loads
   (offline, blocked CDN, old browser), the site is fully usable with zero
   errors and the CSS reveal system covers scroll reveals.
   Division of labour: Motion owns page-enter transitions, staggered
   car-card entrances, tab transitions, hotspot-sheet transitions, viewer
   entrances, button micro-interactions and scroll reveals. GSAP +
   ScrollTrigger stay for the scroll-driven chapters (scroll-to-rotate).
   The Three.js ring wipe keeps owning page-EXIT transitions.
   prefers-reduced-motion: all Motion animations are skipped.
   ========================================================================== */
(function () {
  'use strict';

  // Local copy first (vendored under js/vendor/), CDNs only as fallback.
  var SCRIPT_SRC = '';
  try { SCRIPT_SRC = (document.currentScript && document.currentScript.src) || ''; } catch (e) {}
  var LOCAL_MOTION = SCRIPT_SRC
    ? new URL('vendor/motion.js', SCRIPT_SRC).href
    : 'js/vendor/motion.js';
  var URLS = [
    LOCAL_MOTION,
    'https://cdn.jsdelivr.net/npm/motion@12/dist/motion.js',
    'https://unpkg.com/motion@12/dist/motion.js'
  ];
  var LOAD_TIMEOUT_MS = 8000;
  var ENTER_GRACE_MS = 2000; // skip entrance animation if Motion arrives this late (avoids flashing already-seen content)

  var reducedMotion = false;
  try {
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) { /* matchMedia unavailable — keep animating */ }

  var bootTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;
  var ready = false;
  var settled = false;
  var queue = [];
  var settledHandlers = [];

  function Motion() { return window.Motion || null; }

  function loadScript(src, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      var done = false;
      var timer = setTimeout(function () {
        if (!done) { done = true; s.remove(); reject(new Error('timeout: ' + src)); }
      }, timeoutMs);
      s.onload = function () {
        if (!done) { done = true; clearTimeout(timer); resolve(); }
      };
      s.onerror = function () {
        if (!done) { done = true; clearTimeout(timer); s.remove(); reject(new Error('load error: ' + src)); }
      };
      s.src = src;
      s.async = true;
      document.head.appendChild(s);
    });
  }

  function markReady() {
    var M = Motion();
    if (!M || !M.animate) return false;
    ready = true;
    document.documentElement.classList.add('motion-on');
    var q = queue.slice(); queue = [];
    q.forEach(function (fn) { try { fn(); } catch (e) { /* never throw from transitions */ } });
    settledHandlers.forEach(function (fn) { try { fn(true); } catch (e) {} });
    settledHandlers = [];
    return true;
  }

  function markSettled(ok) {
    if (settled) return;
    settled = true;
    if (!ok) {
      settledHandlers.forEach(function (fn) { try { fn(false); } catch (e) {} });
      settledHandlers = [];
    }
  }

  function loadMotion() {
    if (reducedMotion) { markSettled(false); return; }
    if (Motion() && Motion().animate) { markReady(); markSettled(true); return; }
    var chain = Promise.reject();
    URLS.forEach(function (url) {
      chain = chain.catch(function () { return loadScript(url, LOAD_TIMEOUT_MS); });
    });
    chain.then(function () {
      if (markReady()) markSettled(true);
      else markSettled(false);
    }).catch(function () {
      markSettled(false);
    });
  }

  function whenReady(fn) {
    if (ready) { try { fn(); } catch (e) {} return; }
    queue.push(fn);
  }

  function freshEnough() {
    if (typeof performance === 'undefined' || !performance.now) return true;
    return (performance.now() - bootTime) < ENTER_GRACE_MS;
  }

  /* ---------- page-enter transition (every page load) ---------- */
  function pageEnter() {
    if (!ready || reducedMotion) return;
    var M = Motion();
    var selectors = ['.hero h1', '.hero .lede', '.hero-actions', '.hero-stats', '.car-hero', '.viewer', '.compare-head'];
    var targets = [];
    selectors.forEach(function (sel) {
      var els = document.querySelectorAll(sel);
      for (var i = 0; i < els.length; i++) targets.push(els[i]);
    });
    if (!targets.length || !freshEnough()) return;
    try {
      M.animate(targets, { opacity: [0, 1], y: [14, 0] }, {
        duration: 0.55, delay: M.stagger(0.07), ease: [0.22, 1, 0.36, 1]
      });
    } catch (e) { /* never throw from transitions */ }
  }

  /* ---------- staggered car-card entrances (homepage grid) ---------- */
  function staggerCards(container) {
    if (!ready || reducedMotion || !container) return;
    var cards = container.querySelectorAll('.car-card');
    if (!cards.length || !freshEnough()) return;
    try {
      Motion().animate(cards, { opacity: [0, 1], y: [18, 0] }, {
        duration: 0.5, delay: Motion().stagger(0.06), ease: 'easeOut'
      });
    } catch (e) {}
  }

  /* ---------- tab panel transition ---------- */
  function tabPanel(panel) {
    if (!ready || reducedMotion || !panel) return;
    try {
      Motion().animate(panel, { opacity: [0, 1], y: [10, 0] }, { duration: 0.28, ease: 'easeOut' });
    } catch (e) {}
  }

  /* ---------- hotspot sheet open/close ---------- */
  function sheet(el, show) {
    if (!ready || reducedMotion || !el) return false;
    try {
      if (show) {
        el.hidden = false;
        Motion().animate(el, { opacity: [0, 1], scale: [0.94, 1], y: [8, 0] }, { duration: 0.25, ease: 'easeOut' });
      } else {
        var anim = Motion().animate(el, { opacity: [1, 0] }, { duration: 0.15, ease: 'easeOut' });
        if (anim && anim.finished) {
          anim.finished.then(function () { el.hidden = true; }).catch(function () { el.hidden = true; });
        } else { el.hidden = true; }
      }
      return true;
    } catch (e) { return false; }
  }

  /* ---------- viewer entrance ---------- */
  function viewerIn(el) {
    if (!ready || reducedMotion || !el || !freshEnough()) return;
    try {
      Motion().animate(el, { opacity: [0, 1], y: [14, 0] }, { duration: 0.5, ease: 'easeOut' });
    } catch (e) {}
  }

  /* ---------- button micro-interactions (press feedback) ---------- */
  var pressBound = false;
  function press(scope) {
    if (!ready || reducedMotion || pressBound) return;
    pressBound = true;
    var root = scope || document;
    root.addEventListener('pointerdown', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('.btn, .tool-btn, .chip') : null;
      if (!t) return;
      try { Motion().animate(t, { scale: 0.96 }, { duration: 0.12, ease: 'easeOut' }); } catch (err) {}
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (evt) {
      root.addEventListener(evt, function (e) {
        var t = e.target && e.target.closest ? e.target.closest('.btn, .tool-btn, .chip') : null;
        if (!t) return;
        try {
          Motion().animate(t, { scale: 1 }, { type: 'spring', stiffness: 500, damping: 22 });
        } catch (err) {}
      });
    });
  }

  /* ---------- scroll reveals (Motion inView) ---------- */
  function initScrollReveals() {
    if (!ready || reducedMotion) return;
    var M = Motion();
    var els = document.querySelectorAll('[data-motion-reveal]');
    if (!els.length || !M.inView) return;
    els.forEach(function (el) {
      if (el.dataset.motionBound) return;
      el.dataset.motionBound = '1';
      el.style.opacity = '0';
      el.style.transform = 'translateY(18px)';
      try {
        M.inView(el, function () {
          M.animate(el, { opacity: 1, y: 0 }, { duration: 0.6, ease: 'easeOut' });
        }, { once: true, margin: '-8% 0px -8% 0px' });
      } catch (e) {
        el.style.opacity = '';
        el.style.transform = '';
      }
    });
  }

  /* ---------- boot ---------- */
  function boot() {
    loadMotion();
    whenReady(function () {
      pageEnter();
      press(document);
      initScrollReveals();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.ChakraMotion = {
    get ready() { return ready; },
    whenReady: whenReady,
    onSettled: function (fn) { if (settled) { try { fn(ready); } catch (e) {} } else settledHandlers.push(fn); },
    pageEnter: pageEnter,
    staggerCards: staggerCards,
    tabPanel: tabPanel,
    sheet: sheet,
    viewerIn: viewerIn,
    press: press,
    initScrollReveals: initScrollReveals
  };
})();
