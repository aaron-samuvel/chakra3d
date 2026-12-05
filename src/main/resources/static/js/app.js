/* ==========================================================================
   Chakra3D — shared app logic
   - Loads car data from /api/cars (Spring Boot) with a static fallback to
     data/cars.json (python http.server / file preview).
   - Formatting helpers, compare-list state (localStorage), reveal-on-scroll.
   ========================================================================== */
(function () {
  'use strict';

  var API_BASE = (window.CHAKRA_API_BASE || '').replace(/\/$/, '');
  var DATA_URLS = [API_BASE + '/api/cars', 'data/cars.json', '/data/cars.json'];
  var COMPARE_KEY = 'chakra3d-compare';
  var COMPARE_MAX = 3;

  var cache = null;

  /* ---------- data ---------- */
  function loadCars() {
    if (cache) return Promise.resolve(cache);
    // Try each URL in order; first success wins.
    var chain = Promise.reject();
    DATA_URLS.forEach(function (url) {
      chain = chain.catch(function () {
        return fetch(url, { headers: { 'Accept': 'application/json' } })
          .then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.json();
          })
          .then(function (data) {
            // API returns { cars: [...], site: {...} } or a bare array.
            var cars = Array.isArray(data) ? data : data.cars;
            if (!Array.isArray(cars) || !cars.length) throw new Error('empty data');
            cache = { cars: cars, site: data.site || {} };
            return cache;
          });
      });
    });
    return chain;
  }

  function getCar(cars, slug) {
    for (var i = 0; i < cars.length; i++) if (cars[i].slug === slug) return cars[i];
    return null;
  }

  /* ---------- formatting ---------- */
  function formatLakh(lakh) {
    if (lakh == null) return null;
    // 100 lakh = 1 crore. Prices >= 100 lakh render as crore.
    if (lakh >= 100) {
      var cr = lakh / 100;
      return '₹' + (Number.isInteger(cr) ? cr : cr.toFixed(2).replace(/0$/, '')) + ' Cr';
    }
    return '₹' + lakh + ' Lakh';
  }

  function formatPriceRange(car) {
    var p = car.priceExShowroom || {};
    if (p.minLakh == null && p.maxLakh == null) return 'Price on request';
    if (p.minLakh != null && p.maxLakh != null && p.minLakh === p.maxLakh) {
      return formatLakh(p.minLakh);
    }
    return formatLakh(p.minLakh) + ' – ' + formatLakh(p.maxLakh);
  }

  function inr(n) {
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- compare list (localStorage) ---------- */
  function getCompare() {
    try { return JSON.parse(localStorage.getItem(COMPARE_KEY) || '[]'); } catch (e) { return []; }
  }
  function setCompare(list) {
    try { localStorage.setItem(COMPARE_KEY, JSON.stringify(list)); } catch (e) {}
    updateComparePill();
  }
  function toggleCompare(slug) {
    var list = getCompare();
    var i = list.indexOf(slug);
    if (i >= 0) list.splice(i, 1);
    else {
      if (list.length >= COMPARE_MAX) return { added: false, full: true };
      list.push(slug);
    }
    setCompare(list);
    return { added: i < 0, full: false };
  }
  function isCompared(slug) { return getCompare().indexOf(slug) >= 0; }

  function updateComparePill() {
    var pill = document.querySelector('[data-compare-count]');
    if (pill) pill.textContent = String(getCompare().length);
  }

  /* ---------- reveal on scroll (CSS-first; no library needed) ---------- */
  function initReveals() {
    var els = document.querySelectorAll('.reveal');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
      });
    }, { threshold: 0.12 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------- header compare pill ---------- */
  function initHeader() {
    var pill = document.getElementById('compare-pill');
    if (pill) {
      pill.addEventListener('click', function (e) {
        var list = getCompare();
        if (!list.length) {
          e.preventDefault();
          pill.setAttribute('title', 'Add cars to compare from the car cards below');
        }
      });
    }
    updateComparePill();
  }

  /* ---------- homepage ---------- */
  function carCardHTML(car) {
    var badges = '';
    badges += '<span class="badge ' + (car.segment === 'Indian' ? 'indian' : 'supercar') + '">' + esc(car.segment) + '</span>';
    if (car.discontinued) badges += '<span class="badge discontinued">Discontinued</span>';
    if (car.packStatus === 'coming-soon') badges += '<span class="badge coming">360° pack coming soon</span>';

    var specBits = [];
    if (car.engine) specBits.push('<span><b>' + esc(car.engine.powerBhp) + ' bhp</b></span>');
    if (car.engine) specBits.push('<span>' + esc(car.engine.fuel) + '</span>');
    if (car.mileageKmpl) specBits.push('<span><b>' + esc(car.mileageKmpl) + '</b> kmpl</span>');
    if (car.seating) specBits.push('<span><b>' + car.seating + '</b> seats</span>');

    var compared = isCompared(car.slug);
    return '' +
      '<article class="car-card" data-slug="' + esc(car.slug) + '" data-segment="' + esc(car.segment) + '" data-body="' + esc(car.bodyType) + '" data-fuel="' + esc(car.engine ? car.engine.fuel : '') + '" data-name="' + esc(car.name.toLowerCase()) + '">' +
        '<a class="poster" href="car.html?slug=' + esc(car.slug) + '" aria-label="' + esc(car.name) + ' — view 360°">' +
          '<img src="assets/posters/' + esc(car.slug) + '.svg" alt="' + esc(car.name) + ' poster — 360° pack coming soon" loading="lazy">' +
          '<span class="badge" style="position:absolute;top:12px;left:12px">' + badges + '</span>' +
        '</a>' +
        '<div class="body">' +
          '<h3><a href="car.html?slug=' + esc(car.slug) + '">' + esc(car.name) + '</a></h3>' +
          '<p class="tagline">' + esc(car.tagline) + '</p>' +
          '<div class="price">' + esc(formatPriceRange(car)) + ' <small>ex-showroom' + (car.lastRecorded ? ' · last recorded' : '') + '</small></div>' +
          '<div class="spec-strip">' + specBits.join('') + '</div>' +
          '<div class="card-actions">' +
            '<a class="btn btn-primary btn-sm" href="car.html?slug=' + esc(car.slug) + '">Spin 360°</a>' +
            '<button class="btn btn-sm compare-btn" data-compare="' + esc(car.slug) + '" type="button">' + (compared ? '✓ Comparing' : '+ Compare') + '</button>' +
          '</div>' +
        '</div>' +
      '</article>';
  }

  function initHomepage() {
    var grid = document.getElementById('car-grid');
    if (!grid) return;
    var empty = document.getElementById('grid-empty');
    var state = { segment: 'All', body: 'All', fuel: 'All', q: '' };

    loadCars().then(function (data) {
      grid.innerHTML = data.cars.map(carCardHTML).join('');
      initReveals();
      bindCompareButtons(grid);
      applyFilters();
      // Motion owns the staggered card entrance (visible by default if it
      // never loads — the cards simply render without the stagger).
      if (window.ChakraMotion) window.ChakraMotion.whenReady(function () {
        window.ChakraMotion.staggerCards(grid);
      });
    }).catch(function (err) {
      grid.innerHTML = '<div class="empty-state">Could not load the car list. Check that the backend is running (<code>/api/cars</code>) or that <code>data/cars.json</code> is reachable.</div>';
      console.error('Chakra3D: failed to load cars', err);
    });

    function bindCompareButtons(scope) {
      scope.querySelectorAll('[data-compare]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var res = toggleCompare(btn.getAttribute('data-compare'));
          if (res.full) {
            alert('Compare holds up to ' + COMPARE_MAX + ' cars. Remove one first.');
            return;
          }
          btn.textContent = res.added ? '✓ Comparing' : '+ Compare';
        });
      });
    }

    function applyFilters() {
      var visible = 0;
      grid.querySelectorAll('.car-card').forEach(function (card) {
        var ok = true;
        if (state.segment !== 'All' && card.dataset.segment !== state.segment) ok = false;
        if (state.body !== 'All' && card.dataset.body !== state.body) ok = false;
        if (state.fuel !== 'All' && card.dataset.fuel.indexOf(state.fuel) < 0) ok = false;
        if (state.q && card.dataset.name.indexOf(state.q) < 0) ok = false;
        card.style.display = ok ? '' : 'none';
        if (ok) visible++;
      });
      if (empty) empty.hidden = visible !== 0;
    }

    document.querySelectorAll('[data-filter-group]').forEach(function (group) {
      group.addEventListener('click', function (e) {
        var chip = e.target.closest('.chip');
        if (!chip) return;
        group.querySelectorAll('.chip').forEach(function (c) { c.classList.remove('active'); });
        chip.classList.add('active');
        state[group.getAttribute('data-filter-group')] = chip.getAttribute('data-value');
        applyFilters();
      });
    });

    var search = document.getElementById('car-search');
    if (search) {
      search.addEventListener('input', function () {
        state.q = search.value.trim().toLowerCase();
        applyFilters();
      });
    }
  }

  /* ---------- boot ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    initHeader();
    initHomepage();
    initReveals();
    // Motion (motion.dev) owns the page-enter transition (motion-ui.js runs
    // it on load). GSAP + ScrollTrigger stay for the scroll-driven
    // chapters only — no GSAP hero intro any more, so nothing animates twice.
  });

  window.Chakra3D = {
    loadCars: loadCars,
    getCar: getCar,
    formatLakh: formatLakh,
    formatPriceRange: formatPriceRange,
    inr: inr,
    esc: esc,
    getCompare: getCompare,
    setCompare: setCompare,
    toggleCompare: toggleCompare,
    isCompared: isCompared,
    updateComparePill: updateComparePill,
    initReveals: initReveals
  };
})();
