'use strict';
// LIVE test (needs network): real OKX/CoinGecko/FX endpoints through the parsers + real browser live-mode check.
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const C = require('../src/core.js'); const { serve, dump, text } = require('./_browser.js');
const ROOT = path.join(__dirname, '..'); let n = 0;
async function j(u) { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); assert.ok(r.ok, u + ' HTTP ' + r.status); return r.json(); }
async function t(name, fn) { try { await fn(); n++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } }
(async () => {
  let okx;
  await t('OKX PI-USDT live payload parses', async () => { okx = C.parseOkxTicker(await j('https://www.okx.com/api/v5/market/ticker?instId=PI-USDT')); assert.ok(okx.priceUsd > 0 && okx.priceUsd < 100); });
  await t('CoinGecko live payload parses and is within 5% of OKX', async () => { const cg = C.parseCoinGecko(await j('https://api.coingecko.com/api/v3/simple/price?ids=pi-network&vs_currencies=usd')); assert.ok(Math.abs(cg.priceUsd - okx.priceUsd) / okx.priceUsd < 0.05); });
  await t('FX live payload parses (10 currencies)', async () => { const fx = C.parseFx(await j('https://open.er-api.com/v6/latest/USD')); assert.strictEqual(Object.keys(fx.rates).length, 10); });
  await t('CORS: OKX + FX + CoinGecko allow browser origin', async () => {
    for (const u of ['https://www.okx.com/api/v5/market/ticker?instId=PI-USDT', 'https://open.er-api.com/v6/latest/USD', 'https://api.coingecko.com/api/v3/simple/price?ids=pi-network&vs_currencies=usd']) {
      const r = await fetch(u, { headers: { Origin: 'https://example.pages.dev' } }); const a = r.headers.get('access-control-allow-origin'); assert.ok(a === '*' || a === 'https://example.pages.dev', u + ' ACAO=' + a);
    }
  });
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pitk-live-'));
  cp.execFileSync('node', ['scripts/build.js'], { cwd: ROOT, env: Object.assign({}, process.env, { DIST_DIR: d }), stdio: 'pipe' });
  const { srv, port } = await serve(d);
  try {
    await t('Browser LIVE mode: status switches to "Live price from OKX PI-USDT"', async () => {
      const dom = await dump('http://127.0.0.1:' + port + '/', 8000);
      assert.ok(/class="status ok"/.test(dom), 'status not ok'); assert.ok(/Live price from OKX PI-USDT/.test(text(dom, 'price-status') || ''));
    });
  } finally { srv.close(); }
  console.log(n + ' live tests passed' + (process.exitCode ? ' (WITH FAILURES)' : ''));
})();
