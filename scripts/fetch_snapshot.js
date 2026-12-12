'use strict';
// Refreshes data/snapshot.json from public APIs (no keys). Needs network. Run before build for fresh SEO numbers.
const fs = require('fs'), path = require('path');
const core = require('../src/core.js');
async function j(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(url + ' -> HTTP ' + r.status);
  return r.json();
}
(async () => {
  const okx = core.parseOkxTicker(await j('https://www.okx.com/api/v5/market/ticker?instId=PI-USDT'));
  const fx = core.parseFx(await j('https://open.er-api.com/v6/latest/USD'));
  let cg = null;
  try { cg = core.parseCoinGecko(await j('https://api.coingecko.com/api/v3/simple/price?ids=pi-network&vs_currencies=usd')).priceUsd; } catch (e) { /* cross-check optional */ }
  const dev = cg ? Math.abs(okx.priceUsd - cg) / cg * 100 : null;
  if (dev !== null && dev > 5) throw new Error('OKX vs CoinGecko deviate ' + dev.toFixed(2) + '% - refusing to write snapshot');
  const snap = {
    priceUsd: okx.priceUsd, change24hPct: okx.change24hPct,
    priceTsIso: new Date(okx.ts || Date.now()).toISOString(), priceSource: okx.source,
    coingeckoCrossCheckUsd: cg, crossCheckDevPct: dev,
    fx: fx.rates, fxTsIso: new Date(fx.ts || Date.now()).toISOString(), fxSource: 'open.er-api.com'
  };
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'snapshot.json'), JSON.stringify(snap, null, 2) + '\n');
  console.log('snapshot written', snap.priceTsIso, 'PI =', snap.priceUsd, 'USD', 'crossDev%', dev);
})().catch(e => { console.error('FAILED', e.message); process.exit(1); });
