'use strict';
/* Pi Pioneer Toolkit - pure logic (browser + Node). No DOM, no network. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PiCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var CURRENCIES = [
    { code: 'USD', dec: 2, en: 'US Dollar', vi: 'Đô la Mỹ' },
    { code: 'VND', dec: 0, en: 'Vietnamese Dong', vi: 'Đồng Việt Nam' },
    { code: 'PHP', dec: 2, en: 'Philippine Peso', vi: 'Peso Philippines' },
    { code: 'IDR', dec: 0, en: 'Indonesian Rupiah', vi: 'Rupiah Indonesia' },
    { code: 'INR', dec: 2, en: 'Indian Rupee', vi: 'Rupee Ấn Độ' },
    { code: 'NGN', dec: 2, en: 'Nigerian Naira', vi: 'Naira Nigeria' },
    { code: 'KRW', dec: 0, en: 'South Korean Won', vi: 'Won Hàn Quốc' },
    { code: 'EUR', dec: 2, en: 'Euro', vi: 'Euro' },
    { code: 'THB', dec: 2, en: 'Thai Baht', vi: 'Baht Thái' },
    { code: 'BRL', dec: 2, en: 'Brazilian Real', vi: 'Real Brazil' }
  ];
  var CODES = CURRENCIES.map(function (c) { return c.code; });
  var DEFAULT_SHOCKS = [-50, -30, -20, -10, 0, 10, 20, 50];

  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function pos(x) { return isNum(x) && x > 0; }
  function currency(code) {
    for (var i = 0; i < CURRENCIES.length; i++) if (CURRENCIES[i].code === code) return CURRENCIES[i];
    return null;
  }

  /* ---------- API payload parsers (throw on anything unexpected) ---------- */
  function parseOkxTicker(j) {
    if (!j || j.code !== '0' || !j.data || !j.data[0]) throw new Error('okx: bad payload');
    var d = j.data[0];
    if (d.instId !== 'PI-USDT') throw new Error('okx: wrong instrument');
    var last = parseFloat(d.last), open = parseFloat(d.open24h), ts = parseInt(d.ts, 10);
    if (!pos(last)) throw new Error('okx: bad price');
    return {
      priceUsd: last, // USDT treated as 1 USD (stated on the page)
      change24hPct: pos(open) ? (last - open) / open * 100 : null,
      ts: isNum(ts) && ts > 0 ? ts : null,
      source: 'OKX PI-USDT'
    };
  }
  function parseCoinGecko(j) {
    var p = j && j['pi-network'] && j['pi-network'].usd;
    if (!pos(p)) throw new Error('coingecko: bad payload');
    return { priceUsd: p, change24hPct: null, ts: null, source: 'CoinGecko' };
  }
  function parseFx(j) {
    if (!j || j.result !== 'success' || !j.rates || j.rates.USD !== 1) throw new Error('fx: bad payload');
    var out = {};
    CODES.forEach(function (c) { if (pos(j.rates[c])) out[c] = j.rates[c]; });
    if (!out.USD || !out.VND) throw new Error('fx: missing core currencies');
    var ts = isNum(j.time_last_update_unix) ? j.time_last_update_unix * 1000 : null;
    return { rates: out, ts: ts };
  }

  /* ---------- calculators ---------- */
  function toFiat(pi, priceUsd, rate) {
    if (!(isNum(pi) && pi >= 0 && pos(priceUsd) && pos(rate))) return null;
    var usd = pi * priceUsd;
    return { usd: usd, local: usd * rate };
  }

  function estimateEarnings(i) {
    var keys = ['rewardPi', 'tasksPerHour', 'hoursPerDay', 'daysPerMonth'];
    for (var k = 0; k < keys.length; k++) if (!(isNum(i[keys[k]]) && i[keys[k]] >= 0)) return { ok: false, error: 'invalid:' + keys[k] };
    if (!pos(i.priceUsd)) return { ok: false, error: 'invalid:priceUsd' };
    if (i.daysPerMonth > 31) return { ok: false, error: 'invalid:daysPerMonth' };
    if (i.hoursPerDay > 24) return { ok: false, error: 'invalid:hoursPerDay' };
    var change = isNum(i.priceChangePct) ? i.priceChangePct : 0;
    var fee = isNum(i.feePct) ? i.feePct : 0;
    if (change <= -100) return { ok: false, error: 'invalid:priceChangePct' };
    if (fee < 0 || fee >= 100) return { ok: false, error: 'invalid:feePct' };
    var hoursMonth = i.hoursPerDay * i.daysPerMonth;
    var tasksMonth = i.tasksPerHour * hoursMonth;
    var piGross = tasksMonth * i.rewardPi;
    var piNet = piGross * (1 - fee / 100);
    var usdNow = piNet * i.priceUsd;
    var usdAfter = usdNow * (1 + change / 100);
    return {
      ok: true,
      hoursMonth: hoursMonth, tasksMonth: tasksMonth, piGross: piGross, piNet: piNet,
      usdNow: usdNow, usdAfter: usdAfter, lossUsd: usdAfter - usdNow,
      usdPerHourNow: hoursMonth > 0 ? usdNow / hoursMonth : null,
      usdPerHourAfter: hoursMonth > 0 ? usdAfter / hoursMonth : null
    };
  }

  function scenarioTable(piAmount, priceUsd, shocks) {
    if (!(isNum(piAmount) && piAmount >= 0 && pos(priceUsd))) return [];
    return (shocks || DEFAULT_SHOCKS).map(function (s) {
      var p = priceUsd * (1 + s / 100);
      var v = piAmount * p;
      return { shockPct: s, priceUsd: p, valueUsd: v, deltaUsd: v - piAmount * priceUsd };
    });
  }

  function pnl(i) {
    if (!(isNum(i.holdingsPi) && i.holdingsPi >= 0 && isNum(i.avgCostUsd) && i.avgCostUsd >= 0 && pos(i.priceUsd))) return null;
    var value = i.holdingsPi * i.priceUsd;
    var cost = i.holdingsPi * i.avgCostUsd;
    return { value: value, cost: cost, pnl: value - cost, pnlPct: cost > 0 ? (value - cost) / cost * 100 : null };
  }

  function piNeededForUsd(targetUsd, priceUsd) {
    if (!(isNum(targetUsd) && targetUsd >= 0 && pos(priceUsd))) return null;
    return targetUsd / priceUsd;
  }

  function freshness(tsMs, nowMs, maxHours) {
    if (!isNum(tsMs)) return { ageHours: null, stale: true };
    var h = (nowMs - tsMs) / 3600000;
    return { ageHours: h, stale: h > (maxHours || 24) };
  }

  /* ---------- formatting ---------- */
  function fmtNum(n, locale, maxFrac) {
    if (!isNum(n)) return '—';
    return new Intl.NumberFormat(locale, { maximumFractionDigits: maxFrac }).format(n);
  }
  function fmtMoney(n, code, locale) {
    if (!isNum(n)) return '—';
    var c = currency(code), dec = c ? c.dec : 2, a = Math.abs(n);
    var o = (a > 0 && a < 1 && dec > 0) ? { maximumSignificantDigits: 4 } : { maximumFractionDigits: dec };
    return new Intl.NumberFormat(locale, o).format(n) + ' ' + code;
  }
  function fmtPct(n, locale) {
    if (!isNum(n)) return '—';
    return (n > 0 ? '+' : '') + new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n) + '%';
  }

  function scenarioCsv(rows) {
    var lines = ['price_change_pct,price_usd,value_usd,delta_usd'];
    rows.forEach(function (r) {
      lines.push([r.shockPct, r.priceUsd.toFixed(6), r.valueUsd.toFixed(4), r.deltaUsd.toFixed(4)].join(','));
    });
    return lines.join('\n') + '\n';
  }

  return {
    CURRENCIES: CURRENCIES, CODES: CODES, DEFAULT_SHOCKS: DEFAULT_SHOCKS, currency: currency,
    parseOkxTicker: parseOkxTicker, parseCoinGecko: parseCoinGecko, parseFx: parseFx,
    toFiat: toFiat, estimateEarnings: estimateEarnings, scenarioTable: scenarioTable, pnl: pnl,
    piNeededForUsd: piNeededForUsd, freshness: freshness,
    fmtNum: fmtNum, fmtMoney: fmtMoney, fmtPct: fmtPct, scenarioCsv: scenarioCsv
  };
});
