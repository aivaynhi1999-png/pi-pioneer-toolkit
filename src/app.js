'use strict';
/* Pi Pioneer Toolkit - DOM wiring. No tracking, no cookies, no storage. */
(function () {
  var C = window.PiCore;
  var P = JSON.parse(document.getElementById('page-config').textContent);
  var S = JSON.parse(document.getElementById('snapshot').textContent);
  var qs = new URLSearchParams(location.search);
  var offline = qs.get('offline') === '1';
  var M = P.msg, loc = P.locale;
  var st = {
    priceUsd: S.priceUsd, change24hPct: S.change24hPct, priceTs: Date.parse(S.priceTsIso),
    source: S.priceSource, rates: S.fx, fxTs: Date.parse(S.fxTsIso), live: false, error: false
  };

  function $(id) { return document.getElementById(id); }
  function out(id, text, raw) {
    var el = $(id); if (!el) return;
    el.textContent = text;
    if (raw !== undefined) el.setAttribute('data-raw', String(raw));
  }
  function val(id) {
    var el = $(id); if (!el) return NaN;
    var s = String(el.value).trim().replace(',', '.');
    return s === '' ? NaN : Number(s);
  }
  function rate(code) { return st.rates[code]; }

  function renderStatus() {
    var el = $('price-status'); if (!el) return;
    var fr = C.freshness(st.priceTs, Date.now(), 24);
    var when = new Date(st.priceTs).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    var msg;
    if (st.live) msg = M.live.replace('{src}', st.source);
    else msg = (st.error ? M.liveFail + ' ' : '') + M.snap.replace('{when}', when);
    if (!st.live && fr.stale) msg += ' ' + M.stale;
    el.textContent = msg;
    el.className = 'status ' + (st.live ? 'ok' : 'warn');
    out('price-now', C.fmtNum(st.priceUsd, loc, 6) + ' USD', st.priceUsd);
    out('price-24h', st.change24hPct === null || st.change24hPct === undefined ? '—' : C.fmtPct(st.change24hPct, loc), st.change24hPct);
  }

  function renderConverter() {
    var pi = val('c-amount'), cur = $('c-cur').value;
    var r = C.toFiat(pi, st.priceUsd, rate(cur));
    if (!r) { out('c-local', M.invalid, ''); out('c-usd', '—', ''); out('c-rate', '—', ''); return; }
    out('c-local', C.fmtMoney(r.local, cur, loc), r.local);
    out('c-usd', C.fmtMoney(r.usd, 'USD', loc), r.usd);
    out('c-rate', '1 PI = ' + C.fmtMoney(st.priceUsd * rate(cur), cur, loc), st.priceUsd * rate(cur));
  }

  var lastRows = [];
  function renderEarn() {
    var cur = $('e-cur').value;
    var e = C.estimateEarnings({
      rewardPi: val('e-reward'), tasksPerHour: val('e-tph'), hoursPerDay: val('e-hpd'),
      daysPerMonth: val('e-dpm'), priceUsd: st.priceUsd,
      priceChangePct: val('e-change'), feePct: val('e-fee')
    });
    var ids = ['e-tasks', 'e-pi', 'e-usd-now', 'e-usd-after', 'e-hour', 'e-local'];
    if (!e.ok) { ids.forEach(function (i) { out(i, M.invalid, ''); }); $('e-rows').textContent = ''; lastRows = []; return; }
    out('e-tasks', C.fmtNum(e.tasksMonth, loc, 1), e.tasksMonth);
    out('e-pi', C.fmtNum(e.piNet, loc, 2) + ' PI', e.piNet);
    out('e-usd-now', C.fmtMoney(e.usdNow, 'USD', loc), e.usdNow);
    out('e-usd-after', C.fmtMoney(e.usdAfter, 'USD', loc) + ' (' + C.fmtMoney(e.lossUsd, 'USD', loc) + ')', e.usdAfter);
    out('e-hour', e.usdPerHourNow === null ? '—' : C.fmtMoney(e.usdPerHourNow, 'USD', loc), e.usdPerHourNow);
    var r = rate(cur);
    out('e-local', C.fmtMoney(e.usdAfter * r, cur, loc), e.usdAfter * r);
    lastRows = C.scenarioTable(e.piNet, st.priceUsd);
    var tb = $('e-rows'); tb.textContent = '';
    lastRows.forEach(function (row) {
      var tr = document.createElement('tr');
      [C.fmtPct(row.shockPct, loc), C.fmtNum(row.priceUsd, loc, 6), C.fmtMoney(row.valueUsd, 'USD', loc), C.fmtMoney(row.deltaUsd, 'USD', loc)].forEach(function (t, k) {
        var td = document.createElement('td'); td.textContent = t; if (k > 0) td.className = 'num'; tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
  }

  function renderPnl() {
    var r = C.pnl({ holdingsPi: val('p-hold'), avgCostUsd: val('p-cost'), priceUsd: st.priceUsd });
    if (!r) { ['p-value', 'p-total', 'p-pnl', 'p-pct'].forEach(function (i) { out(i, M.invalid, ''); }); return; }
    out('p-value', C.fmtMoney(r.value, 'USD', loc), r.value);
    out('p-total', C.fmtMoney(r.cost, 'USD', loc), r.cost);
    out('p-pnl', C.fmtMoney(r.pnl, 'USD', loc), r.pnl);
    out('p-pct', r.pnlPct === null ? '—' : C.fmtPct(r.pnlPct, loc), r.pnlPct);
  }

  function renderAll() { renderStatus(); renderConverter(); renderEarn(); renderPnl(); }

  function download() {
    if (!lastRows.length) return;
    var blob = new Blob([C.scenarioCsv(lastRows)], { type: 'text/csv' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'pi-price-scenarios.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function getJson(url) {
    var ctl = new AbortController();
    var t = setTimeout(function () { ctl.abort(); }, 6000);
    return fetch(url, { signal: ctl.signal, cache: 'no-store' }).then(function (r) {
      clearTimeout(t);
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    });
  }

  function loadLive() {
    var price = getJson('https://www.okx.com/api/v5/market/ticker?instId=PI-USDT').then(C.parseOkxTicker)
      .catch(function () {
        return getJson('https://api.coingecko.com/api/v3/simple/price?ids=pi-network&vs_currencies=usd').then(C.parseCoinGecko);
      });
    var fx = getJson('https://open.er-api.com/v6/latest/USD').then(C.parseFx);
    return Promise.allSettled([price, fx]).then(function (res) {
      if (res[0].status === 'fulfilled') {
        var p = res[0].value;
        st.priceUsd = p.priceUsd; st.source = p.source; st.live = true;
        if (p.change24hPct !== null) st.change24hPct = p.change24hPct;
        st.priceTs = p.ts || Date.now();
      } else st.error = true;
      if (res[1].status === 'fulfilled') {
        Object.keys(res[1].value.rates).forEach(function (k) { st.rates[k] = res[1].value.rates[k]; });
      }
      renderAll();
    });
  }

  function init() {
    var amt = qs.get('amt'), cur = qs.get('cur');
    if (amt && isFinite(Number(amt)) && Number(amt) >= 0) $('c-amount').value = amt;
    if (cur && C.currency(cur.toUpperCase())) { $('c-cur').value = cur.toUpperCase(); $('e-cur').value = cur.toUpperCase(); }
    Array.prototype.forEach.call(document.querySelectorAll('input, select'), function (el) {
      el.addEventListener('input', renderAll); el.addEventListener('change', renderAll);
    });
    var b = $('btn-csv'); if (b) b.addEventListener('click', download);
    renderAll();
    document.documentElement.setAttribute('data-ready', '1');
    if (!offline) loadLive();
  }
  init();
})();
