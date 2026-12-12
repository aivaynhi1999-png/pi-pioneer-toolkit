'use strict';
const assert = require('assert');
const C = require('../src/core.js');
let n = 0;
function t(name, fn) { try { fn(); n++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } }
const near = (a, b, eps) => assert.ok(Math.abs(a - b) <= (eps || 1e-9), a + ' != ' + b);

t('parseOkxTicker valid', () => {
  const r = C.parseOkxTicker({ code: '0', data: [{ instId: 'PI-USDT', last: '0.05271', open24h: '0.05088', ts: '1797108021669' }] });
  near(r.priceUsd, 0.05271); near(r.change24hPct, (0.05271 - 0.05088) / 0.05088 * 100, 1e-6); assert.strictEqual(r.ts, 1797108021669);
});
t('parseOkxTicker rejects wrong instrument / bad price / error code', () => {
  assert.throws(() => C.parseOkxTicker({ code: '0', data: [{ instId: 'BTC-USDT', last: '1' }] }));
  assert.throws(() => C.parseOkxTicker({ code: '0', data: [{ instId: 'PI-USDT', last: '0' }] }));
  assert.throws(() => C.parseOkxTicker({ code: '51001', data: [] }));
  assert.throws(() => C.parseOkxTicker(null));
});
t('parseOkxTicker open24h missing -> change null', () => {
  assert.strictEqual(C.parseOkxTicker({ code: '0', data: [{ instId: 'PI-USDT', last: '0.05', open24h: '' }] }).change24hPct, null);
});
t('parseCoinGecko', () => {
  near(C.parseCoinGecko({ 'pi-network': { usd: 0.0527 } }).priceUsd, 0.0527);
  assert.throws(() => C.parseCoinGecko({}));
  assert.throws(() => C.parseCoinGecko({ 'pi-network': { usd: -1 } }));
});
t('parseFx', () => {
  const r = C.parseFx({ result: 'success', rates: { USD: 1, VND: 26000, EUR: 0.9, XXX: 5 }, time_last_update_unix: 1000 });
  assert.deepStrictEqual(Object.keys(r.rates).sort(), ['EUR', 'USD', 'VND']); assert.strictEqual(r.ts, 1000000);
  assert.throws(() => C.parseFx({ result: 'error' }));
  assert.throws(() => C.parseFx({ result: 'success', rates: { USD: 1 } }));
  assert.throws(() => C.parseFx({ result: 'success', rates: { USD: 2, VND: 1 } }));
});
t('toFiat', () => {
  const r = C.toFiat(100, 0.05, 26000); near(r.usd, 5); near(r.local, 130000);
  assert.strictEqual(C.toFiat(-1, 0.05, 1), null); assert.strictEqual(C.toFiat(NaN, 0.05, 1), null); assert.strictEqual(C.toFiat(1, 0, 1), null);
  near(C.toFiat(0, 0.05, 1).usd, 0);
});
t('estimateEarnings base case', () => {
  const e = C.estimateEarnings({ rewardPi: 10, tasksPerHour: 6, hoursPerDay: 2, daysPerMonth: 20, priceUsd: 0.05, priceChangePct: -20, feePct: 0 });
  assert.ok(e.ok); near(e.hoursMonth, 40); near(e.tasksMonth, 240); near(e.piNet, 2400);
  near(e.usdNow, 120); near(e.usdAfter, 96); near(e.lossUsd, -24); near(e.usdPerHourNow, 3); near(e.usdPerHourAfter, 2.4);
});
t('estimateEarnings fee', () => {
  const e = C.estimateEarnings({ rewardPi: 10, tasksPerHour: 6, hoursPerDay: 2, daysPerMonth: 20, priceUsd: 0.05, feePct: 10 });
  near(e.piNet, 2160); near(e.usdAfter, e.usdNow);
});
t('estimateEarnings zero hours -> no per-hour', () => {
  const e = C.estimateEarnings({ rewardPi: 10, tasksPerHour: 6, hoursPerDay: 0, daysPerMonth: 20, priceUsd: 0.05 });
  assert.ok(e.ok); assert.strictEqual(e.usdPerHourNow, null); near(e.piNet, 0);
});
t('estimateEarnings validation', () => {
  const base = { rewardPi: 1, tasksPerHour: 1, hoursPerDay: 1, daysPerMonth: 1, priceUsd: 0.05 };
  const bad = [{ rewardPi: -1 }, { tasksPerHour: NaN }, { hoursPerDay: 25 }, { daysPerMonth: 32 }, { priceUsd: 0 }, { priceChangePct: -100 }, { priceChangePct: -150 }, { feePct: 100 }, { feePct: -1 }, { rewardPi: Infinity }];
  bad.forEach((o) => assert.strictEqual(C.estimateEarnings(Object.assign({}, base, o)).ok, false, JSON.stringify(o)));
});
t('scenarioTable', () => {
  const rows = C.scenarioTable(1000, 0.05);
  assert.strictEqual(rows.length, 8); near(rows[0].priceUsd, 0.025); near(rows[0].valueUsd, 25); near(rows[0].deltaUsd, -25);
  const z = rows.find((r) => r.shockPct === 0); near(z.deltaUsd, 0);
  assert.deepStrictEqual(C.scenarioTable(-1, 0.05), []); assert.deepStrictEqual(C.scenarioTable(1, 0), []);
});
t('pnl', () => {
  const p = C.pnl({ holdingsPi: 1000, avgCostUsd: 0.1, priceUsd: 0.05 });
  near(p.value, 50); near(p.cost, 100); near(p.pnl, -50); near(p.pnlPct, -50);
  assert.strictEqual(C.pnl({ holdingsPi: 10, avgCostUsd: 0, priceUsd: 0.05 }).pnlPct, null);
  assert.strictEqual(C.pnl({ holdingsPi: -1, avgCostUsd: 0, priceUsd: 0.05 }), null);
});
t('piNeededForUsd', () => { near(C.piNeededForUsd(100, 0.05), 2000); assert.strictEqual(C.piNeededForUsd(1, 0), null); });
t('freshness', () => {
  const now = 100 * 3600000;
  assert.strictEqual(C.freshness(now - 3600000, now).stale, false);
  assert.strictEqual(C.freshness(now - 25 * 3600000, now).stale, true);
  assert.strictEqual(C.freshness(null, now).stale, true);
});
t('formatting', () => {
  assert.strictEqual(C.fmtNum(NaN, 'en-US', 2), '—');
  assert.strictEqual(C.fmtMoney(1234.567, 'USD', 'en-US'), '1,234.57 USD');
  assert.strictEqual(C.fmtMoney(1234567.8, 'VND', 'en-US'), '1,234,568 VND');
  assert.strictEqual(C.fmtMoney(0.052671, 'USD', 'en-US'), '0.05267 USD');
  assert.strictEqual(C.fmtPct(5, 'en-US'), '+5%'); assert.strictEqual(C.fmtPct(-20.456, 'en-US'), '-20.46%');
});
t('scenarioCsv', () => {
  const csv = C.scenarioCsv(C.scenarioTable(100, 0.05, [-10, 0]));
  assert.strictEqual(csv, 'price_change_pct,price_usd,value_usd,delta_usd\n-10,0.045000,4.5000,-0.5000\n0,0.050000,5.0000,0.0000\n');
});
t('currency table sane', () => {
  assert.strictEqual(C.CURRENCIES.length, 10); assert.ok(C.currency('VND')); assert.strictEqual(C.currency('XXX'), null);
  assert.strictEqual(new Set(C.CODES).size, C.CODES.length);
});
console.log(n + ' core tests passed' + (process.exitCode ? ' (WITH FAILURES)' : ''));
