/* ==========================================================================
   Chakra3D — car detail page
   Renders everything from data/cars.json (via /api/cars): title, price,
   tabs (Overview / 360° View / Specs / Variants / Colours), spec categories,
   variant table with "adds over previous trim", colour swatches, EMI
   calculator, similar cars, and the 360° viewer.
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
    if (!slug) { root.innerHTML = '<div class="empty-state">No car selected. <a href="index.html">Back to all cars</a></div>'; return; }

    window.Chakra3D.loadCars().then(function (data) {
      var car = window.Chakra3D.getCar(data.cars, slug);
      if (!car) {
        root.innerHTML = '<div class="empty-state">Unknown car: ' + esc(slug) + '. <a href="index.html">Back to all cars</a></div>';
        return;
      }
      document.title = car.name + ' — Chakra3D';
      render(car, data);
      window.Chakra3D.initReveals();
    }).catch(function (err) {
      root.innerHTML = '<div class="empty-state">Could not load this car.</div>';
      console.error('Chakra3D car page failed', err);
    });

    function render(car, data) {
      var site = data.site || {};
      var pricesAsOf = site.pricesAsOf || 'December 2026';
      var orMin = car.priceOnRoad && car.priceOnRoad.minLakh;
      var orMax = car.priceOnRoad && car.priceOnRoad.maxLakh;
      var orBase = orMin != null ? orMin : orMax;
      var onRoad = orBase != null
        ? fmtLakh(orBase) + (orMax != null && orMax !== orBase ? ' – ' + fmtLakh(orMax) : '') + ' on-road, ' + esc((car.priceOnRoad && car.priceOnRoad.city) || 'Mumbai')
        : null;

      var badges = '<span class="badge ' + (car.segment === 'Indian' ? 'indian' : 'supercar') + '">' + esc(car.segment) + '</span>' +
        (car.discontinued ? '<span class="badge discontinued">Discontinued</span>' : '') +
        (car.dataStatus === 'indicative' ? '<span class="badge coming">Data pending verification</span>' : '');

      var emiLine = car.emiFrom
        ? 'EMI from ' + inr(car.emiFrom) + '/month'
        : 'Use the EMI calculator below';

      var html = '' +
      '<div class="car-hero">' +
        '<div class="crumbs"><a href="index.html">All cars</a> &nbsp;/&nbsp; ' + esc(car.segment) + ' &nbsp;/&nbsp; ' + esc(car.name) + '</div>' +
        '<div class="car-title-row"><h1>' + esc(car.name) + '</h1><span class="year">' + esc(car.generation || car.year) + '</span>' + badges + '</div>' +
        '<p class="car-tagline">' + esc(car.tagline) + '</p>' +
        '<div class="car-price-row">' +
          '<span class="price-big">' + esc(fmt(car)) + ' <small>ex-showroom' + (car.lastRecorded ? ' · last recorded' : '') + '</small></span>' +
          (onRoad ? '<span class="muted">' + onRoad + '</span>' : '') +
          '<span class="emi-line">' + emiLine + '</span>' +
        '</div>' +
        '<p class="small muted">Prices as of ' + esc(pricesAsOf) + ' · Source: ' + esc(car.dataSource || 'CarWale') + '. Re-check on CarWale before the site goes live.</p>' +
        (car.dataStatus === 'indicative'
          ? '<div class="data-note">⚠ Specs and prices for this car are indicative — confirm them on CarWale before launch.</div>'
          : '') +
        (car.notes ? '<p class="small muted" style="margin-top:10px">' + esc(car.notes) + '</p>' : '') +
      '</div>' +

      // The viewer is the star of the page: always visible, right under the
      // title and price — never hidden behind a tab.
      '<section class="viewer-section" id="viewer-section" aria-label="360° viewer">' + viewerHTML(car) + '</section>' +

      '<div class="tabs" role="tablist">' +
        '<button type="button" data-tab="overview" class="active" role="tab">Overview</button>' +
        '<button type="button" data-tab="specs" role="tab">Specs &amp; Features</button>' +
        '<button type="button" data-tab="variants" role="tab">Variants</button>' +
        '<button type="button" data-tab="colours" role="tab">Colours</button>' +
      '</div>' +

      '<div class="tab-panel" data-panel="overview">' + overviewHTML(car, data.cars || []) + '</div>' +
      '<div class="tab-panel" data-panel="specs" hidden>' + specsHTML(car) + '</div>' +
      '<div class="tab-panel" data-panel="variants" hidden>' + variantsHTML(car) + '</div>' +
      '<div class="tab-panel" data-panel="colours" hidden>' + coloursHTML(car) + '</div>';

      root.innerHTML = html;

      // Tabs (below the viewer). The old "360° View" tab is gone — the
      // viewer is always visible; view360 deep-links scroll to it instead.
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
      // Deep-link: ?tab=view360 scrolls to the viewer.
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
        cmpBtn.textContent = window.Chakra3D.isCompared(car.slug) ? '✓ In compare list' : '+ Add to compare';
        cmpBtn.addEventListener('click', function () {
          var res = window.Chakra3D.toggleCompare(car.slug);
          if (res.full) { alert('Compare holds up to 3 cars. Remove one first.'); return; }
          cmpBtn.textContent = res.added ? '✓ In compare list' : '+ Add to compare';
        });
      }

      // EMI calculator — on-road price if known, else ex-showroom max.
      var emiRoot = root.querySelector('[data-emi]');
      if (emiRoot && window.ChakraEMI) {
        var base = (car.priceOnRoad && car.priceOnRoad.maxLakh) || (car.priceExShowroom && car.priceExShowroom.maxLakh) || 1000000;
        var onRoadPrice = Math.round(base * 1.15) * 100000 / 100000; // rough on-road ≈ ex-showroom × 1.15 when only ex-showroom is known
        // If we have a real on-road figure, use its max; otherwise estimate from ex-showroom.
        if (car.priceOnRoad && car.priceOnRoad.maxLakh) onRoadPrice = car.priceOnRoad.maxLakh * 100000;
        else onRoadPrice = (car.priceExShowroom.maxLakh || 10) * 100000 * 1.15;
        window.ChakraEMI.init(emiRoot, Math.round(onRoadPrice));
      }
    }

    function overviewHTML(car, cars) {
      // The four cards are driven by this car's own data — the same
      // boilerplate on every car page read as hardcoded.
      var specCount = (car.specCategories || []).reduce(function (n, c) { return n + ((c.items || []).length); }, 0);
      var catCount = (car.specCategories || []).length;
      var varCount = (car.variants || []).length;
      var colCount = (car.colours || []).length;
      var similarNames = (car.similar || []).map(function (s) {
        for (var i = 0; i < cars.length; i++) if (cars[i].slug === s) return cars[i].name;
        return null;
      }).filter(Boolean);
      var orMin = car.priceOnRoad && car.priceOnRoad.minLakh;
      var orMax = car.priceOnRoad && car.priceOnRoad.maxLakh;
      var onRoadShort = orMin != null
        ? fmtLakh(orMin) + (orMax != null && orMax !== orMin ? ' – ' + fmtLakh(orMax) : '') + ' on-road'
        : null;
      var cards = [
        { n: '01', h: 'Spin it', p: 'Drag the ' + esc(car.name) + ' around in the 360° viewer — 144 frames, one full turn. Poster loads first; the pack loads when you ask for it.' },
        { n: '02', h: 'Read it', p: specCount + ' specs in ' + catCount + ' categories, ' + varCount + ' variant' + (varCount === 1 ? '' : 's') + ', ' + colCount + ' colours — specs in collapsible categories, variants that show what each trim adds.' },
        { n: '03', h: 'Price it', p: fmt(car) + ' ex-showroom' + (onRoadShort ? ' · ' + onRoadShort : '') + (car.emiFrom ? ' · EMI from ' + inr(car.emiFrom) + '/month' : '') + ' — down payment, tenure and rate sliders, plus the full amortisation schedule.' },
        { n: '04', h: 'Compare it', p: 'Add up to 3 cars and compare key highlights first, then the full spec sheet, with a plain-language verdict.' + (similarNames.length ? ' Similar to this one: ' + esc(similarNames.join(' · ')) + '.' : '') }
      ];
      var chapters = '' +
        '<div class="chapter" data-scroll-scrub>' +
          '<h3>Design — scroll to spin</h3>' +
          '<p>Scroll through this chapter and the car turns with you. The same 144 frames as the viewer, scrubbed by the page itself.</p>' +
          '<div class="chapter-frame"><img src="assets/posters/' + esc(car.slug) + '.svg" alt="' + esc(car.name) + ' poster"></div>' +
        '</div>' +
        '<div class="chapter"><h3>Performance</h3><p>' +
          (car.engine ? esc(car.engine.type) + ' — ' + car.engine.powerBhp + ' bhp, ' + car.engine.torqueNm + ' Nm. ' : '') +
          (car.performance && car.performance.zeroToHundred ? '0–100 km/h in ' + car.performance.zeroToHundred + ' s' : '') +
          (car.performance && car.performance.topSpeedKmph ? ', top speed ' + car.performance.topSpeedKmph + ' km/h.' : '.') +
          '</p></div>' +
        '<div class="chapter"><h3>Details</h3><p>' +
          esc((car.features || []).slice(0, 4).join(' · ')) +
          '</p></div>';

      return '' +
        '<div class="why-grid">' + cards.map(function (c) {
          return '<div class="why-card" data-motion-reveal><span class="why-num">' + c.n + '</span><h3>' + c.h + '</h3><p>' + c.p + '</p></div>';
        }).join('') + '</div>' +
        '<div style="margin-top:26px;display:flex;gap:10px;flex-wrap:wrap">' +
          '<button class="btn btn-primary" type="button" data-goto-tab="view360">Open the 360° view</button>' +
          '<button class="btn" type="button" data-compare="' + esc(car.slug) + '">+ Add to compare</button>' +
        '</div>' +
        chapters;
    }

    function viewerHTML(car) {
      return '' +
      '<div class="viewer" data-viewer>' +
        '<div class="viewer-stage" data-viewer-stage>' +
          '<div class="viewer-poster-wrap" data-viewer-poster-wrap>' +
            '<img class="viewer-poster" data-viewer-poster draggable="false" src="assets/posters/' + esc(car.slug) + '.svg" alt="' + esc(car.name) + ' poster">' +
          '</div>' +
          '<img class="frame" data-viewer-frame draggable="false" alt="" hidden>' +
          '<span class="viewer-badge">360°</span>' +
          '<div class="viewer-loading" data-viewer-loading hidden>' +
            '<div data-viewer-loading-text>Loading 360° pack…</div>' +
            '<div class="bar"><i data-viewer-loading-bar></i></div>' +
          '</div>' +
          '<div class="pack-coming" data-viewer-coming hidden>' +
            '<h3>360° pack coming soon</h3>' +
            '<p>The 144-frame pack for the ' + esc(car.name) + ' has not been rendered yet. ' +
            'Tap a numbered dot to preview a feature — the full spin lights up once the pack is dropped under <code>packs/' + esc(car.slug) + '/</code>.</p>' +
            '<button class="btn btn-primary btn-sm" type="button" data-load-pack>Try loading the pack</button>' +
          '</div>' +
          '<div class="viewer-hint" data-viewer-hint>Drag to spin · ← → to step · scroll to rotate</div>' +
          '<div class="viewer-frame-label" data-viewer-frame-label>Poster</div>' +
          '<div class="hotspot-sheet" data-hotspot-sheet hidden>' +
            '<button class="close-sheet" type="button" data-sheet-close aria-label="Close">✕</button>' +
            '<span class="sheet-tag" data-sheet-tag hidden>Preview</span>' +
            '<h4 data-sheet-title></h4><p data-sheet-text></p>' +
          '</div>' +
        '</div>' +
        '<div class="viewer-toolbar">' +
          '<button class="tool-btn" type="button" data-spin-toggle>▶ Auto-spin</button>' +
          '<button class="tool-btn" type="button" data-zoom-out>− Zoom</button>' +
          '<span class="zoom-label" data-zoom-label>1.0×</span>' +
          '<button class="tool-btn" type="button" data-zoom-in>+ Zoom</button>' +
          '<button class="tool-btn" type="button" data-fullscreen>⛶ Fullscreen</button>' +
          '<span class="spacer"></span>' +
          '<button class="tool-btn" type="button" data-download-frame>↓ Download frame</button>' +
          '<button class="tool-btn" type="button" data-share-frame>Share this angle</button>' +
          '<button class="tool-btn" type="button" data-sound-toggle>🔊 Sound</button>' +
        '</div>' +
        '<div class="viewer-scrub">' +
          '<input type="range" min="1" max="144" value="1" step="1" data-viewer-scrub aria-label="Frame scrubber">' +
          '<div class="scrub-labels"><span>Frame 0001 — front</span><span>Frame 0073 — rear</span><span>Frame 0144 — full turn</span></div>' +
        '</div>' +
      '</div>' +
      '<p class="small muted" style="margin-top:12px">Keyboard: ← → step frames · Home reset · + / − zoom · Esc exit fullscreen. ' +
      'The pack is 144 frames at 1600×900 WebP; the poster above is a placeholder until the real pack is rendered.</p>';
    }

    function specsHTML(car) {
      var cats = (car.specCategories || []).map(function (cat) {
        var rows = cat.items.map(function (it) {
          return '<div class="spec-row"><dt>' + esc(it.label) + '</dt><dd>' + esc(it.value) + '</dd></div>';
        }).join('');
        return '<details class="spec-cat" open><summary>' + esc(cat.name) + '<span class="cat-count">' + cat.items.length + ' items</span></summary><div class="spec-rows">' + rows + '</div></details>';
      }).join('');
      var feats = (car.features || []).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('');
      return '<h3 style="margin-bottom:14px">Specifications &amp; features</h3>' + cats +
        '<h3 style="margin:26px 0 12px">Key features</h3><ul>' + feats + '</ul>';
    }

    function variantsHTML(car) {
      var rows = (car.variants || []).map(function (v) {
        var price = (v.priceMinLakh != null || v.priceMaxLakh != null)
          ? fmtLakh(v.priceMinLakh) + (v.priceMaxLakh && v.priceMaxLakh !== v.priceMinLakh ? ' – ' + fmtLakh(v.priceMaxLakh) : '')
          : '—';
        var adds = (v.adds || []).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('');
        return '<tr><td><b>' + esc(v.name) + '</b></td><td class="v-price">' + price + ' <span class="muted small">ex-showroom</span></td><td><ul class="v-adds">' + adds + '</ul></td></tr>';
      }).join('');
      return '<h3 style="margin-bottom:14px">Variants</h3>' +
        '<div class="table-scroll"><table class="variant-table"><thead><tr><th>Variant</th><th>Price</th><th>Features over previous trim</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<p class="small muted" style="margin-top:12px">Each row shows only what that trim adds over the one below it — the fastest way to read a variant table.</p>' +
        '<div class="emi-panel" data-emi style="margin-top:22px">' + emiHTML(car) + '</div>';
    }

    function emiHTML(car) {
      return '' +
        '<h3>EMI calculator</h3>' +
        '<p class="muted small">On-road price is estimated from ex-showroom where CarWale does not list it. Figures are illustrative — processing fees and credit approval not included.</p>' +
        '<div class="emi-field"><label>Down payment <output data-emi-down-out></output></label>' +
          '<input type="range" data-emi-down min="0" max="1000000" step="10000" value="200000"></div>' +
        '<div class="emi-field"><label>Tenure <output data-emi-tenure-out></output></label>' +
          '<input type="range" data-emi-tenure min="1" max="8" step="1" value="5"></div>' +
        '<div class="emi-field"><label>Interest rate <output data-emi-rate-out></output></label>' +
          '<input type="range" data-emi-rate min="6" max="20" step="0.5" value="9.5"></div>' +
        '<div class="emi-result"><span data-emi-value>—</span> <small>/ month</small></div>' +
        '<div class="emi-breakdown"><span>Loan amount <b data-emi-loan>—</b></span><span>Interest <b data-emi-interest>—</b></span><span>Total payable <b data-emi-total>—</b></span></div>' +
        '<div class="emi-bars"><div class="bar-principal" data-emi-bar-principal style="width:80%"></div><div class="bar-interest" data-emi-bar-interest style="width:20%"></div></div>' +
        '<div class="emi-legend"><span><i style="background:var(--accent)"></i>Principal</span><span><i style="background:#5a6b7d"></i>Interest</span></div>' +
        '<div class="table-scroll" style="margin-top:14px"><table class="amort-table"><thead><tr><th>Year</th><th>Principal</th><th>Interest</th><th>Balance</th></tr></thead><tbody data-emi-schedule></tbody></table></div>';
    }

    function coloursHTML(car) {
      var chips = (car.colours || []).map(function (c) {
        var isPack = c.toLowerCase() === (car.packColour || '').toLowerCase();
        return '<span class="colour-chip"><span class="swatch' + (isPack ? ' pack-colour' : '') + '" style="background:' + colourHex(c) + '" title="' + esc(c) + '"></span>' + esc(c) + (isPack ? ' <span class="muted small">· pack colour</span>' : '') + '</span>';
      }).join('');
      return '<h3 style="margin-bottom:14px">Colours</h3><div class="colour-list">' + chips + '</div>' +
        '<p class="small muted" style="margin-top:16px">The 360° pack is rendered in one colour (' + esc(car.packColour || '—') + '). The swatches above show every colour the car is sold in.</p>';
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

  document.addEventListener('DOMContentLoaded', function () {
    initCarPage();
    // "Open the 360° view" buttons inside the overview tab scroll to the
    // viewer (it is always visible now, above the tabs).
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-goto-tab]');
      if (!btn) return;
      var tab = btn.getAttribute('data-goto-tab');
      if (tab === 'view360') {
        var vs = document.getElementById('viewer-section');
        if (vs) vs.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      var tabBtn = document.querySelector('[data-tab="' + tab + '"]');
      if (tabBtn) { tabBtn.click(); tabBtn.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  });
})();
