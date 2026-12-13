/* ==========================================================================
   Chakra3D — car detail page
   Renders from data/cars.json (via /api/cars): name + price, the 360°
   viewer, tabs (Overview / Specs / Variants / Colours), EMI calculator.
   Few words only: short data-driven labels and values. Internal research
   fields (notes, dataSource, dataStatus, tagline) are never rendered.
   ========================================================================== */
(function () {
  'use strict';

  function initCarPage() {
    var root = document.getElementById('car-root');
    if (!root) return;
    var esc = window.Chakra3D.esc;
    var fmt = window.Chakra3D.formatPriceRange;
    var fmtLakh = window.Chakra3D.formatLakh;
    var inr = window.Chakra3D.inr;

    var slug = new URLSearchParams(location.search).get('slug') || '';
    if (!slug) { root.innerHTML = '<div class="empty-state"><a href="index.html">Cars</a></div>'; return; }

    window.Chakra3D.loadCars().then(function (data) {
      var car = window.Chakra3D.getCar(data.cars, slug);
      if (!car) {
        root.innerHTML = '<div class="empty-state"><a href="index.html">Cars</a></div>';
        return;
      }
      document.title = car.name + ' — Chakra3D';
      render(car, data);
      window.Chakra3D.initReveals();
    }).catch(function (err) {
      root.innerHTML = '<div class="empty-state">—</div>';
      console.error('Chakra3D car page failed', err);
    });

    function render(car, data) {
      var html = '' +
      '<div class="car-hero">' +
        '<h1>' + esc(car.name) + '</h1>' +
        '<div class="car-price">' + esc(fmt(car)) + '</div>' +
      '</div>' +

      // The viewer is the star of the page: always visible, right under the
      // name and price — never hidden behind a tab.
      '<section class="viewer-section" id="viewer-section" aria-label="360° viewer">' + viewerHTML(car) + '</section>' +

      '<div class="tabs" role="tablist">' +
        '<button type="button" data-tab="overview" class="active" role="tab">Overview</button>' +
        '<button type="button" data-tab="specs" role="tab">Specs</button>' +
        '<button type="button" data-tab="variants" role="tab">Variants</button>' +
        '<button type="button" data-tab="colours" role="tab">Colours</button>' +
      '</div>' +

      '<div class="tab-panel" data-panel="overview">' + overviewHTML(car) + '</div>' +
      '<div class="tab-panel" data-panel="specs" hidden>' + specsHTML(car) + '</div>' +
      '<div class="tab-panel" data-panel="variants" hidden>' + variantsHTML(car) + '</div>' +
      '<div class="tab-panel" data-panel="colours" hidden>' + coloursHTML(car) + '</div>';

      root.innerHTML = html;

      // Tabs (below the viewer).
      root.querySelectorAll('[data-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          root.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          var panel = null;
          root.querySelectorAll('[data-panel]').forEach(function (p) {
            var show = p.dataset.panel === btn.dataset.tab;
            p.hidden = !show;
            if (show) panel = p;
          });
          if (panel && window.ChakraMotion) window.ChakraMotion.tabPanel(panel);
        });
      });
      // Deep-link: ?tab=view360 scrolls to the viewer; ?tab=specs etc. opens that tab.
      var tabParam = new URLSearchParams(location.search).get('tab');
      if (tabParam === 'view360') {
        var vs = document.getElementById('viewer-section');
        if (vs) vs.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (tabParam) {
        var tabBtn = root.querySelector('[data-tab="' + tabParam + '"]');
        if (tabBtn) tabBtn.click();
      }

      // Viewer (always on, front and centre).
      var viewerRoot = root.querySelector('[data-viewer]');
      if (viewerRoot && window.ChakraViewer) {
        window.__chakraViewer = window.ChakraViewer.init(viewerRoot, car.slug, car);
        window.__chakraViewer.initScrollScrub();
        if (window.ChakraMotion) window.ChakraMotion.viewerIn(viewerRoot);
      }

      // Compare button.
      var cmpBtn = root.querySelector('[data-compare]');
      if (cmpBtn) {
        cmpBtn.textContent = window.Chakra3D.isCompared(car.slug) ? '✓ Compare' : '+ Compare';
        cmpBtn.addEventListener('click', function () {
          var res = window.Chakra3D.toggleCompare(car.slug);
          if (res.full) { alert('Max 3 cars.'); return; }
          cmpBtn.textContent = res.added ? '✓ Compare' : '+ Compare';
        });
      }

      // EMI calculator — on-road price if known, else ex-showroom max.
      // Price-on-request cars (no price) get no EMI panel (see variantsHTML).
      var emiRoot = root.querySelector('[data-emi]');
      if (emiRoot && window.ChakraEMI) {
        var onRoadPrice = null;
        if (car.priceOnRoad && car.priceOnRoad.maxLakh) onRoadPrice = car.priceOnRoad.maxLakh * 100000;
        else if (car.priceExShowroom && car.priceExShowroom.maxLakh) onRoadPrice = car.priceExShowroom.maxLakh * 100000 * 1.15;
        if (onRoadPrice) window.ChakraEMI.init(emiRoot, Math.round(onRoadPrice));
      }
    }

    function overviewHTML(car) {
      // Key numbers only — short label + value, no sentences.
      var rows = [];
      if (car.engine && car.engine.powerBhp) rows.push(['Power', car.engine.powerBhp + ' bhp']);
      if (car.engine && car.engine.torqueNm) rows.push(['Torque', car.engine.torqueNm + ' Nm']);
      if (car.performance && car.performance.zeroToHundred) rows.push(['0–100', car.performance.zeroToHundred + ' s']);
      if (car.performance && car.performance.topSpeedKmph) rows.push(['Top speed', car.performance.topSpeedKmph + ' km/h']);
      if (car.seating) rows.push(['Seats', String(car.seating)]);
      if (car.bootLitres) rows.push(['Boot', car.bootLitres + ' L']);
      if (car.mileageKmpl) rows.push(['Mileage', String(car.mileageKmpl).split('(')[0].trim() + ' kmpl']);
      if (car.engine && car.engine.fuel) rows.push(['Fuel', car.engine.fuel]);
      if (car.emiFrom) rows.push(['EMI from', inr(car.emiFrom) + '/mo']);
      var grid = rows.map(function (r) {
        return '<div class="key-num"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
      }).join('');
      return '<div class="key-grid">' + grid + '</div>' +
        '<div style="margin-top:20px">' +
          '<button class="btn" type="button" data-compare="' + esc(car.slug) + '">+ Compare</button>' +
        '</div>';
    }

    function viewerHTML(car) {
      return '' +
      '<div class="viewer" data-viewer>' +
        '<div class="viewer-stage" data-viewer-stage>' +
          '<div class="viewer-poster-wrap" data-viewer-poster-wrap>' +
            '<img class="viewer-poster" data-viewer-poster draggable="false" src="assets/posters/' + esc(car.slug) + '.svg" alt="' + esc(car.name) + '">' +
          '</div>' +
          '<img class="frame" data-viewer-frame draggable="false" alt="" hidden>' +
          '<span class="viewer-badge">360°</span>' +
          '<div class="viewer-loading" data-viewer-loading hidden>' +
            '<div data-viewer-loading-text>…</div>' +
            '<div class="bar"><i data-viewer-loading-bar></i></div>' +
          '</div>' +
          '<div class="pack-coming" data-viewer-coming hidden>' +
            '<h3>360° soon</h3>' +
            '<button class="btn btn-primary btn-sm" type="button" data-load-pack>Load</button>' +
          '</div>' +
          '<div class="viewer-hint" data-viewer-hint>Drag to spin</div>' +
          '<div class="hotspot-sheet" data-hotspot-sheet hidden>' +
            '<button class="close-sheet" type="button" data-sheet-close aria-label="Close">✕</button>' +
            '<h4 data-sheet-title></h4><p data-sheet-text></p>' +
          '</div>' +
        '</div>' +
        '<div class="viewer-toolbar">' +
          '<button class="tool-btn" type="button" data-spin-toggle>▶ Spin</button>' +
          '<button class="tool-btn" type="button" data-explode-toggle hidden>Explode</button>' +
          '<button class="tool-btn" type="button" data-zoom-out aria-label="Zoom out">−</button>' +
          '<span class="zoom-label" data-zoom-label>1.0×</span>' +
          '<button class="tool-btn" type="button" data-zoom-in aria-label="Zoom in">+</button>' +
          '<button class="tool-btn" type="button" data-fullscreen aria-label="Fullscreen">⛶</button>' +
          '<span class="spacer"></span>' +
          '<button class="tool-btn" type="button" data-download-frame aria-label="Download frame">↓</button>' +
          '<button class="tool-btn" type="button" data-share-frame>Share</button>' +
          '<button class="tool-btn" type="button" data-sound-toggle aria-label="Sound">🔊</button>' +
        '</div>' +
        '<div class="viewer-scrub">' +
          '<input type="range" min="1" max="144" value="1" step="1" data-viewer-scrub aria-label="Frame scrubber">' +
        '</div>' +
      '</div>';
    }

    function specsHTML(car) {
      var cats = (car.specCategories || []).map(function (cat) {
        var rows = cat.items.map(function (it) {
          return '<div class="spec-row"><dt>' + esc(it.label) + '</dt><dd>' + esc(window.Chakra3D.cleanValue(it.value)) + '</dd></div>';
        }).join('');
        return '<details class="spec-cat" open><summary>' + esc(cat.name) + '</summary><div class="spec-rows">' + rows + '</div></details>';
      }).join('');
      var feats = (car.features || []).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('');
      return cats + '<h3 class="panel-sub">Features</h3><ul class="feature-list">' + feats + '</ul>';
    }

    function variantsHTML(car) {
      var rows = (car.variants || []).map(function (v) {
        var price = (v.priceMinLakh != null || v.priceMaxLakh != null)
          ? fmtLakh(v.priceMinLakh) + (v.priceMaxLakh && v.priceMaxLakh !== v.priceMinLakh ? ' – ' + fmtLakh(v.priceMaxLakh) : '')
          : '—';
        var adds = (v.adds || []).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('');
        return '<tr><td><b>' + esc(v.name) + '</b></td><td class="v-price">' + price + '</td><td><ul class="v-adds">' + adds + '</ul></td></tr>';
      }).join('');
      var hasPrice = (car.priceOnRoad && car.priceOnRoad.maxLakh) ||
        (car.priceExShowroom && car.priceExShowroom.maxLakh);
      return '<div class="table-scroll"><table class="variant-table"><thead><tr><th>Variant</th><th>Price</th><th>Adds</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        (hasPrice ? '<div class="emi-panel" data-emi style="margin-top:22px">' + emiHTML(car) + '</div>' : '');
    }

    function emiHTML(car) {
      return '' +
        '<h3>EMI</h3>' +
        '<div class="emi-field"><label>Down <output data-emi-down-out></output></label>' +
          '<input type="range" data-emi-down min="0" max="1000000" step="10000" value="200000"></div>' +
        '<div class="emi-field"><label>Years <output data-emi-tenure-out></output></label>' +
          '<input type="range" data-emi-tenure min="1" max="8" step="1" value="5"></div>' +
        '<div class="emi-field"><label>Rate <output data-emi-rate-out></output></label>' +
          '<input type="range" data-emi-rate min="6" max="20" step="0.5" value="9.5"></div>' +
        '<div class="emi-result"><span data-emi-value>—</span> <small>/mo</small></div>' +
        '<div class="emi-breakdown"><span>Loan <b data-emi-loan>—</b></span><span>Interest <b data-emi-interest>—</b></span><span>Total <b data-emi-total>—</b></span></div>' +
        '<div class="emi-bars"><div class="bar-principal" data-emi-bar-principal style="width:80%"></div><div class="bar-interest" data-emi-bar-interest style="width:20%"></div></div>' +
        '<div class="emi-legend"><span><i style="background:var(--accent)"></i>Principal</span><span><i style="background:#5a6b7d"></i>Interest</span></div>' +
        '<div class="table-scroll" style="margin-top:14px"><table class="amort-table"><thead><tr><th>Year</th><th>Principal</th><th>Interest</th><th>Balance</th></tr></thead><tbody data-emi-schedule></tbody></table></div>';
    }

    function coloursHTML(car) {
      var chips = (car.colours || []).map(function (c) {
        var isPack = c.toLowerCase() === (car.packColour || '').toLowerCase();
        return '<span class="colour-chip"><span class="swatch' + (isPack ? ' pack-colour' : '') + '" style="background:' + colourHex(c) + '" title="' + esc(c) + '"></span>' + esc(c) + '</span>';
      }).join('');
      return '<div class="colour-list">' + chips + '</div>';
    }

    function colourHex(name) {
      var map = {
        'Stealth Black': '#1a1c1e', 'Everest White': '#e8e6e0', 'Tango Red': '#a01e22',
        'Battleship Grey': '#6b7076', 'Artemis Silver': '#c9ccd1', 'Jeans Blue': '#2e4a6b',
        'Galaxy Grey': '#4a4d52', 'Deep Forest': '#1e3d2f', 'Calgary White': '#eceae4',
        'Daytona Grey': '#55585e', 'Pristine White': '#f2f0ea', 'Flame Red': '#b01e24',
        'Creative Ocean': '#2b6a7a', 'Fearless Purple': '#4b2a5e', 'Splendid Silver': '#c7c9cc',
        'Luster Blue': '#3d6b8e', 'Novel Orange': '#c96a1e', 'Magma Grey': '#5c5f63',
        'Sizzling Red': '#b01e24', 'Pearl Arctic White': '#f4f2ec', 'Pearl Midnight Black': '#141518',
        'Bianco Canopus': '#e9e7e1', 'Verde Mantis': '#7ac143', 'Arancio Argos': '#e8641b',
        'Giallo Inti': '#f2c200', 'Nero Nemesis': '#101012', 'Grigio Titans': '#6e7278',
        'Rosso Corsa': '#c40000', 'Bianco Avus': '#f0ede6', 'Argento Nürburgring': '#b9bcbe',
        'Blu Tour de France': '#1e4a7a', 'Grigio Silverstone': '#8a8d90', 'Nero Daytona': '#17181a',
        'Rosso Scuderia': '#a80000', 'Giallo Modena': '#f5c518', 'Carmine Red': '#9e1b1e',
        'Cartagena Yellow Metallic': '#d8c25a', 'Lugano Blue': '#2a5a8a', 'Slate Grey Neo': '#5b6066',
        'Crayon': '#d5d3cc', 'White': '#f2f2f2', 'Black': '#0f0f10', 'Guards Red': '#c1121f',
        'Jet Black Metallic': '#0c0d0f', 'GT Silver Metallic': '#c0c4c8'
      };
      return map[name] || '#888888';
    }
  }

  document.addEventListener('DOMContentLoaded', initCarPage);
})();
