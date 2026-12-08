/* ==========================================================================
   Chakra3D — compare up to 3 cars
   Selection lives in localStorage (chakra3d-compare) and/or ?cars=a,b,c.
   Key Highlights table first, then the full spec sheet by category,
   a Finance/EMI row, and a plain-language verdict line.
   ========================================================================== */
(function () {
  'use strict';

  function initCompare() {
    var root = document.getElementById('compare-root');
    if (!root) return;
    var esc = window.Chakra3D.esc;
    var inr = window.Chakra3D.inr;
    var fmt = window.Chakra3D.formatPriceRange;

    var params = new URLSearchParams(location.search);
    var requested = params.has('cars') ? params.get('cars').split(',') : window.Chakra3D.getCompare();

    window.Chakra3D.loadCars().then(function (data) {
      var cars = data.cars;
      var bySlug = Object.create(null);
      cars.forEach(function (c) { bySlug[c.slug] = c; });
      var selected = [];
      if (Array.isArray(requested)) {
        requested.forEach(function (value) {
          var slug = typeof value === 'string' ? value.trim() : '';
          if (bySlug[slug] && selected.length < 3 && !selected.includes(slug)) selected.push(slug);
        });
      }

      // Picker: three dropdowns.
      var picker = document.getElementById('compare-picker');
      picker.innerHTML = [0, 1, 2].map(function (i) {
        var opts = '<option value="">— Car —</option>' +
          cars.map(function (c) {
            var state = selected[i] === c.slug ? ' selected' : selected.includes(c.slug) ? ' disabled' : '';
            return '<option value="' + esc(c.slug) + '"' + state + '>' + esc(c.name) + '</option>';
          }).join('');
        return '<select data-compare-slot="' + i + '" aria-label="Compare car ' + (i + 1) + '">' + opts + '</select>';
      }).join('');
      picker.querySelectorAll('select').forEach(function (sel) {
        sel.addEventListener('change', function () {
          var next = [];
          picker.querySelectorAll('select').forEach(function (s) { if (s.value) next.push(s.value); });
          var url = new URL(location.href);
          url.searchParams.set('cars', next.join(','));
          location.href = url.toString();
        });
      });

      var chosen = selected.map(function (s) { return bySlug[s]; }).filter(Boolean);
      if (!chosen.length) {
        root.innerHTML = '<div class="empty-state">Pick up to 3 cars.</div>';
        return;
      }

      var html = '<div class="table-scroll"><table class="compare-table"><thead><tr><th class="row-label"></th>' +
        chosen.map(function (c) {
          return '<th class="car-head"><a href="car.html?slug=' + esc(c.slug) + '">' + esc(c.name) + '</a></th>';
        }).join('') + '</tr></thead><tbody>';

      // Key Highlights first.
      html += '<tr class="cat-head"><td colspan="' + (chosen.length + 1) + '">Key Highlights</td></tr>';
      html += row('Price', chosen.map(function (c) { return esc(fmt(c)); }));
      html += row('Engine', chosen.map(function (c) { return esc(c.engine ? c.engine.type : '—'); }));
      html += row('Power', chosen.map(function (c) { return c.engine ? '<b>' + c.engine.powerBhp + ' bhp</b>' : '—'; }));
      html += row('Torque', chosen.map(function (c) { return c.engine ? c.engine.torqueNm + ' Nm' : '—'; }));
      html += row('Gearbox', chosen.map(function (c) { return esc(c.transmission || '—'); }));
      html += row('Fuel', chosen.map(function (c) { return esc(c.engine ? c.engine.fuel : '—'); }));
      html += row('Mileage', chosen.map(function (c) { return esc(c.mileageKmpl || '—'); }));
      html += row('0–100', chosen.map(function (c) { return c.performance && c.performance.zeroToHundred ? c.performance.zeroToHundred + ' s' : '—'; }));
      html += row('Seats', chosen.map(function (c) { return c.seating ? String(c.seating) : '—'; }));
      html += row('Boot', chosen.map(function (c) { return c.bootLitres ? c.bootLitres + ' L' : '—'; }));
      html += row('EMI /mo', chosen.map(function (c) {
        var price = (c.priceExShowroom && (c.priceExShowroom.minLakh || c.priceExShowroom.maxLakh)) || null;
        if (price == null) return '—';
        var principal = price * 100000 * 0.8;
        var monthly = window.ChakraEMI.emi(principal, 9.5, 60);
        return inr(monthly);
      }));

      // Full spec sheet, category by category (union of category names).
      var catNames = [];
      chosen.forEach(function (c) {
        (c.specCategories || []).forEach(function (cat) {
          if (catNames.indexOf(cat.name) < 0) catNames.push(cat.name);
        });
      });
      catNames.forEach(function (catName) {
        html += '<tr class="cat-head"><td colspan="' + (chosen.length + 1) + '">' + esc(catName) + '</td></tr>';
        var labels = [];
        chosen.forEach(function (c) {
          (c.specCategories || []).forEach(function (cat) {
            if (cat.name !== catName) return;
            cat.items.forEach(function (it) { if (labels.indexOf(it.label) < 0) labels.push(it.label); });
          });
        });
        labels.forEach(function (label) {
          html += row(label, chosen.map(function (c) {
            var val = '—';
            (c.specCategories || []).forEach(function (cat) {
              if (cat.name !== catName) return;
              cat.items.forEach(function (it) { if (it.label === label) val = it.value; });
            });
            return esc(window.Chakra3D.cleanValue(val));
          }));
        });
      });

      html += '</tbody></table></div>';
      root.innerHTML = html;
      window.Chakra3D.initReveals();
    }).catch(function (err) {
      root.innerHTML = '<div class="empty-state">—</div>';
      console.error('Chakra3D compare failed', err);
    });

    function row(label, cells) {
      return '<tr><th class="row-label">' + esc(label) + '</th>' +
        cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>';
    }
  }

  document.addEventListener('DOMContentLoaded', initCompare);
})();
