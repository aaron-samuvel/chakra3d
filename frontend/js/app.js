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

  /* Spec values sometimes carry research-source parentheticals
     ("… (CarWale test, …)", "… (carandbike; CarWale does not list …)").
     Those are internal notes, never UI copy: strip them at render time.
     The data file itself is untouched. */
  function cleanValue(v) {
    return String(v == null ? '' : v)
      .replace(/\s*\([^)]*(?:carwale|carandbike)[^)]*\)/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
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
    // The Compare pill always navigates: compare.html has its own empty
    // state ("Pick up to 3 cars above…"), so an empty list must never
    // swallow the click and leave the user on the same page looking at a
    // dead link.
    updateComparePill();
  }

  /* ---------- homepage ---------- */
  // Cars with a live pack get real-render posters (480/960 WebP from spin
  // frame 0001); anything else keeps its SVG. SVG is also the onerror
  // fallback, so a missing poster never shows a broken image.
  // Poster URLs carry a version so the 1-year immutable cache is safe:
  // bump this whenever poster WebPs are regenerated (app.js itself is
  // served no-cache, so the new URLs reach visitors immediately).
  var POSTER_VERSION = '20261228a';
  var RENDER_POSTERS = {
    'tata-nexon': true, 'lamborghini-revuelto': true, 'porsche-911': true,
    'ford-mustang': true, 'brabus-g900': true, 'ferrari-daytona-sp3': true, 'toyota-fortuner': true
  };

  function posterImgHTML(car, index) {
    var svg = 'assets/posters/' + esc(car.slug) + '.svg';
    var first = index === 0;
    var loading = first ? 'eager" fetchpriority="high' : 'lazy';
    if (!RENDER_POSTERS[car.slug]) {
      return '<img src="' + svg + '" alt="' + esc(car.name) +
        '" width="960" height="540" loading="' + loading + '" decoding="async">';
    }
    var base = 'assets/posters/' + esc(car.slug);
    var v = '?v=' + POSTER_VERSION;
    // sizes must match the real grid: 1 column until 693px (card = vw-40),
    // 2 columns until 1027px (card = 50vw-27), then 3 columns capped by
    // the 1180px wrap (card 371px). The old 50vw-at-660px value made a
    // 620px card load the 480px poster and look blurry.
    return '<img src="' + base + '-960.webp' + v + '" srcset="' + base + '-480.webp' + v + ' 480w, ' +
      base + '-960.webp' + v + ' 960w" sizes="(max-width: 693px) calc(100vw - 40px), (max-width: 1027px) calc(50vw - 27px), 371px" ' +
      'alt="' + esc(car.name) + '" width="960" height="540" loading="' + loading +
      '" decoding="async" onerror="this.onerror=null;this.removeAttribute(\'srcset\');this.src=\'' + svg + '\'">';
  }

  function carCardHTML(car, index, ready) {
    // Name + price + one short spec line. Nothing else.
    var spec = '';
    if (car.engine && car.engine.powerBhp) spec = car.engine.powerBhp + ' bhp';
    if (car.seating) spec += (spec ? ' · ' : '') + car.seating + ' seats';

    var compared = isCompared(car.slug);
    return '' +
      '<article class="car-card" data-slug="' + esc(car.slug) + '" data-segment="' + esc(car.segment) + '" data-body="' + esc(car.bodyType) + '" data-fuel="' + esc(car.engine ? car.engine.fuel : '') + '" data-name="' + esc(car.name.toLowerCase()) + '">' +
        '<a class="poster" href="car.html?slug=' + esc(car.slug) + '" aria-label="' + esc(car.name) + '">' +
          posterImgHTML(car, index) +
        '</a>' +
        '<div class="body">' +
          '<h3><a href="car.html?slug=' + esc(car.slug) + '">' + esc(car.name) + '</a></h3>' +
          '<div class="price">' + esc(formatPriceRange(car)) + '</div>' +
          (spec ? '<div class="spec-line">' + esc(spec) + '</div>' : '') +
          '<div class="card-actions">' +
            (ready
              ? '<a class="btn btn-primary btn-sm" href="car.html?slug=' + esc(car.slug) + '">360°</a>'
              : '<span class="btn btn-sm coming-soon" aria-disabled="true">Coming soon</span>') +
            '<button class="btn btn-sm compare-btn" data-compare="' + esc(car.slug) + '" type="button">' + (compared ? '✓ Compare' : '+ Compare') + '</button>' +
          '</div>' +
        '</div>' +
      '</article>';
  }

  /* ---------- pack readiness (homepage order) ----------
     Cars with a live 360 pack sort first, so a finished pack floats to
     the front on its own — no car name or fixed order is hardcoded.
     Readiness comes from the backend (GET /api/packs/{slug}/status),
     never the packStatus field in cars.json, which goes stale. Any
     failure (no backend, timeout, bad reply) counts as "not ready",
     so the grid falls back to the original order with no errors. */
  function packReady(car) {
    var controller = ('AbortController' in window) ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 3000) : null;
    var opts = { headers: { 'Accept': 'application/json' } };
    if (controller) opts.signal = controller.signal;
    return fetch(API_BASE + '/api/packs/' + encodeURIComponent(car.slug) + '/status', opts)
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (status) { return status ? !!status.ready : null; })
      .catch(function () { return null; })
      .then(function (ready) {
        if (timer) clearTimeout(timer);
        return ready;
      });
  }

  // Initial readiness guess before the backend answers: a car with a
  // real-render poster was rendered from a finished pack, so it is ready;
  // anything else (Fortuner) is coming soon until status says otherwise.
  function initialReady(car) { return !!RENDER_POSTERS[car.slug]; }

  function sortReadyFirst(cars) {
    return Promise.all(cars.map(function (car, i) {
      return packReady(car).then(function (ready) {
        return { car: car, ready: ready === null ? initialReady(car) : ready, index: i };
      });
    })).then(function (rows) {
      // Stable: ready packs first, original relative order otherwise.
      rows.sort(function (a, b) {
        if (a.ready !== b.ready) return a.ready ? -1 : 1;
        return a.index - b.index;
      });
      return rows;
    }).catch(function () {
      return cars.map(function (car, i) {
        return { car: car, ready: initialReady(car), index: i };
      });
    });
  }

  // Static catalogue first: data/cars.json is a plain static file, so the
  // grid renders as soon as the HTML/JS arrive instead of waiting on
  // /api/cars + 7 pack-status calls (a cold backend used to leave the
  // grid empty). The API + status answers then refresh order/labels.
  function loadCarsStatic() {
    return fetch('data/cars.json', { headers: { 'Accept': 'application/json' } })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        var cars = Array.isArray(data) ? data : data.cars;
        if (!Array.isArray(cars) || !cars.length) throw new Error('empty data');
        return cars;
      });
  }

  function initHomepage() {
    var grid = document.getElementById('car-grid');
    if (!grid) return;
    var empty = document.getElementById('grid-empty');
    var state = { segment: 'All', body: 'All', fuel: 'All', q: '' };

    var rendered = false;
    function renderRows(rows, animate) {
      grid.innerHTML = rows.map(function (row, i) {
        return carCardHTML(row.car, i, row.ready);
      }).join('');
      rendered = true;
      initReveals();
      bindCompareButtons(grid);
      applyFilters();
      if (animate && window.ChakraMotion) window.ChakraMotion.whenReady(function () {
        window.ChakraMotion.staggerCards(grid);
      });
    }
    function initialRows(cars) {
      var rows = cars.map(function (car, i) {
        return { car: car, ready: initialReady(car), index: i };
      });
      rows.sort(function (a, b) {
        if (a.ready !== b.ready) return a.ready ? -1 : 1;
        return a.index - b.index;
      });
      return rows;
    }

    // 1) Instant: static catalogue, no backend wait.
    loadCarsStatic().then(function (cars) {
      renderRows(initialRows(cars), true);
      return cars;
    }).catch(function () { return null; }).then(function (staticCars) {
      // 2) Async refresh: API catalogue (fresher than the static copy)
      //    + per-pack status for order and Coming soon labels. Any
      //    failure keeps the instant grid exactly as rendered.
      return loadCars().then(function (data) { return data.cars; })
        .catch(function () { return staticCars; })
        .then(function (cars) {
          if (!cars) throw new Error('no catalogue');
          return sortReadyFirst(cars);
        })
        .then(function (rows) { renderRows(rows, !rendered); });
    }).catch(function (err) {
      if (!rendered) {
        grid.innerHTML = '<div class="empty-state">—</div>';
        console.error('Chakra3D: failed to load cars', err);
      }
    });

    function bindCompareButtons(scope) {
      scope.querySelectorAll('[data-compare]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var res = toggleCompare(btn.getAttribute('data-compare'));
          if (res.full) {
            alert('Max ' + COMPARE_MAX + ' cars.');
            return;
          }
          btn.textContent = res.added ? '✓ Compare' : '+ Compare';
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
    cleanValue: cleanValue,
    getCompare: getCompare,
    setCompare: setCompare,
    toggleCompare: toggleCompare,
    isCompared: isCompared,
    updateComparePill: updateComparePill,
    initReveals: initReveals
  };
})();
