/* ==========================================================================
   Chakra3D — EMI calculator (pure JS)
   Standard reducing-balance formula:
     EMI = P × r × (1+r)^n / ((1+r)^n − 1)
   Sliders: down payment, tenure (1–8 years), interest rate (6–20%).
   Renders the monthly EMI, principal/interest split bar and a yearly
   amortisation schedule. No server needed.
   ========================================================================== */
(function () {
  'use strict';

  function emi(principal, annualRatePct, months) {
    var r = annualRatePct / 100 / 12;
    if (r === 0) return principal / months;
    var pow = Math.pow(1 + r, months);
    return principal * r * pow / (pow - 1);
  }

  function schedule(principal, annualRatePct, months, monthlyEmi) {
    var r = annualRatePct / 100 / 12;
    var rows = [];
    var balance = principal;
    var totalInterest = 0;
    var year = 0;
    var yPrincipal = 0, yInterest = 0;
    for (var m = 1; m <= months; m++) {
      var interest = balance * r;
      var principalPart = monthlyEmi - interest;
      balance -= principalPart;
      totalInterest += interest;
      yPrincipal += principalPart;
      yInterest += interest;
      if (m % 12 === 0 || m === months) {
        year++;
        rows.push({
          year: year,
          principal: Math.round(yPrincipal),
          interest: Math.round(yInterest),
          balance: Math.max(0, Math.round(balance))
        });
        yPrincipal = 0; yInterest = 0;
      }
    }
    return { rows: rows, totalInterest: Math.round(totalInterest) };
  }

  function initEmi(root, onRoadPrice) {
    if (!root) return;
    var inr = window.Chakra3D.inr;
    var downEl = root.querySelector('[data-emi-down]');
    var tenureEl = root.querySelector('[data-emi-tenure]');
    var rateEl = root.querySelector('[data-emi-rate]');
    var outDown = root.querySelector('[data-emi-down-out]');
    var outTenure = root.querySelector('[data-emi-tenure-out]');
    var outRate = root.querySelector('[data-emi-rate-out]');
    var outEmi = root.querySelector('[data-emi-value]');
    var outLoan = root.querySelector('[data-emi-loan]');
    var outInterest = root.querySelector('[data-emi-interest]');
    var outTotal = root.querySelector('[data-emi-total]');
    var barP = root.querySelector('[data-emi-bar-principal]');
    var barI = root.querySelector('[data-emi-bar-interest]');
    var tableBody = root.querySelector('[data-emi-schedule]');
    var maxDown = Math.max(100000, Math.round(onRoadPrice * 0.8));

    downEl.max = String(maxDown);
    downEl.step = '10000';
    if (parseInt(downEl.value, 10) > maxDown) downEl.value = String(Math.round(maxDown / 4));

    function render() {
      var down = parseInt(downEl.value, 10) || 0;
      var tenureYears = parseInt(tenureEl.value, 10) || 5;
      var rate = parseFloat(rateEl.value) || 9.5;
      var principal = Math.max(0, onRoadPrice - down);
      var months = tenureYears * 12;
      var monthly = emi(principal, rate, months);
      var s = schedule(principal, rate, months, monthly);
      var total = principal + s.totalInterest;

      outDown.textContent = inr(down);
      outTenure.textContent = tenureYears + (tenureYears === 1 ? ' year' : ' years');
      outRate.textContent = rate.toFixed(1) + '% p.a.';
      outEmi.textContent = inr(monthly);
      outLoan.textContent = inr(principal);
      outInterest.textContent = inr(s.totalInterest);
      outTotal.textContent = inr(total);
      var pPct = total > 0 ? (principal / total) * 100 : 100;
      if (barP) barP.style.width = pPct + '%';
      if (barI) barI.style.width = (100 - pPct) + '%';
      if (tableBody) {
        tableBody.innerHTML = s.rows.map(function (row) {
          return '<tr><td>Year ' + row.year + '</td><td>' + inr(row.principal) + '</td><td>' + inr(row.interest) + '</td><td>' + inr(row.balance) + '</td></tr>';
        }).join('');
      }
    }

    [downEl, tenureEl, rateEl].forEach(function (el) {
      el.addEventListener('input', render);
    });
    render();
  }

  window.ChakraEMI = { init: initEmi, emi: emi };
})();
