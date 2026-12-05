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
    var fromQuery = (params.get('cars') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    var selected = fromQuery.length ? fromQuery.slice(0, 3) : window.Chakra3D.getCompare();

    window.Chakra3D.loadCars().then(function (data) {
      var cars = data.cars;
      var bySlug = {};
      cars.forEach(function (c) { bySlug[c.slug] = c; });

      // Picker: three dropdowns.
      var picker = document.getElementById('compare-picker');
      picker.innerHTML = [0, 1, 2].map(function (i) {
        var opts = '<option value="">— Choose a car —</option>' +
          cars.map(function (c) {
            return '<option value="' + esc(c.slug) + '"' + (selected[i] === c.slug ? ' selected' : '') + '>' + esc(c.name) + '</option>';
          }).join('');
        return '<select data-compare-slot="' + i + '" aria-label="Compare car ' + (i + 1) + '">' + opts + '</select>';
      }).join('');
      picker.querySelectorAll('select').forEach(function (sel) {
        sel.addEventListener('change', function () {
          var next = [];
          picker.querySelectorAll('select').forEach(function (s) { if (s.value) next.push(s.value); });
          var url = new URL(location.href);
          if (next.length) url.searchParams.set('cars', next.join(','));
          else url.searchParams.delete('cars');
          location.href = url.toString();
        });
      });

      var chosen = selected.map(function (s) { return bySlug[s]; }).filter(Boolean);
      if (!chosen.length) {
        root.innerHTML = '<div class="empty-state">Pick up to 3 cars above to compare them side by side.</div>';
        return;
      }

      var html = '<div class="table-scroll"><table class="compare-table"><thead><tr><th class="row-label"></th>' +
        chosen.map(function (c) {
          return '<th class="car-head"><a href="car.html?slug=' + esc(c.slug) + '">' + esc(c.name) + '</a><br><span class="muted small">' + esc(c.generation || '') + '</span></th>';
        }).join('') + '</tr></thead><tbody>';

      // Key Highlights first.
      html += '<tr class="cat-head"><td colspan="' + (chosen.length + 1) + '">Key Highlights</td></tr>';
      html += row('Price (ex-showroom)', chosen.map(function (c) { return esc(fmt(c)) + (c.lastRecorded ? ' <span class="muted small">last recorded</span>' : ''); }));
      html += row('Engine', chosen.map(function (c) { return esc(c.engine ? c.engine.type : '—'); }));
      html += row('Power', chosen.map(function (c) { return c.engine ? '<b>' + c.engine.powerBhp + ' bhp</b>' : '—'; }));
      html += row('Torque', chosen.map(function (c) { return c.engine ? c.engine.torqueNm + ' Nm' : '—'; }));
      html += row('Transmission', chosen.map(function (c) { return esc(c.transmission || '—'); }));
      html += row('Fuel type', chosen.map(function (c) { return esc(c.engine ? c.engine.fuel : '—'); }));
      html += row('Mileage', chosen.map(function (c) { return esc(c.mileageKmpl || '—'); }));
      html += row('0–100 km/h', chosen.map(function (c) { return c.performance && c.performance.zeroToHundred ? c.performance.zeroToHundred + ' s' : '—'; }));
      html += row('Seating', chosen.map(function (c) { return c.seating ? c.seating + ' seats' : '—'; }));
      html += row('Boot space', chosen.map(function (c) { return c.bootLitres ? c.bootLitres + ' litres' : '—'; }));

      // Finance row (EMI for 5 years at 9.5%, 20% down, on ex-showroom max or min).
      html += '<tr class="cat-head"><td colspan="' + (chosen.length + 1) + '">Finance</td></tr>';
      html += row('EMI (5 yrs, 9.5%, 20% down)', chosen.map(function (c) {
        var price = (c.priceExShowroom && (c.priceExShowroom.minLakh || c.priceExShowroom.maxLakh)) || null;
        if (price == null) return '—';
        var principal = price * 100000 * 0.8;
        var monthly = window.ChakraEMI.emi(principal, 9.5, 60);
        return inr(monthly) + ' / month';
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
            return esc(val);
          }));
        });
      });

      html += '</tbody></table></div>';
      root.innerHTML = html + verdictHTML(chosen);
      window.Chakra3D.initReveals();
    }).catch(function (err) {
      root.innerHTML = '<div class="empty-state">Could not load the car list.</div>';
      console.error('Chakra3D compare failed', err);
    });

    function row(label, cells) {
      return '<tr><th class="row-label">' + esc(label) + '</th>' +
        cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>';
    }

    function verdictHTML(chosen) {
      var priced = chosen.filter(function (c) { return c.priceExShowroom && c.priceExShowroom.minLakh != null; });
      if (priced.length < 2) return '';
      var cheapest = priced.slice().sort(function (a, b) { return a.priceExShowroom.minLakh - b.priceExShowroom.minLakh; })[0];
      var priciest = priced.slice().sort(function (a, b) { return b.priceExShowroom.minLakh - a.priceExShowroom.minLakh; })[0];
      var mostPowerful = chosen.filter(function (c) { return c.engine; })
        .slice().sort(function (a, b) { return b.engine.powerBhp - a.engine.powerBhp; })[0];
      var text = 'Hence the <b>' + esc(cheapest.name) + '</b> is the cheapest here, starting at ' +
        esc(window.Chakra3D.formatLakh(cheapest.priceExShowroom.minLakh)) + ' ex-showroom, while the <b>' +
        esc(priciest.name) + '</b> is the most expensive at ' +
        esc(window.Chakra3D.formatLakh(priciest.priceExShowroom.minLakh)) + '.';
      if (mostPowerful) {
        text += ' The <b>' + esc(mostPowerful.name) + '</b> is the most powerful, with ' + mostPowerful.engine.powerBhp + ' bhp.';
      }
      return '<div class="verdict">' + text + '</div>';
    }
  }

  document.addEventListener('DOMContentLoaded', initCompare);
})();
