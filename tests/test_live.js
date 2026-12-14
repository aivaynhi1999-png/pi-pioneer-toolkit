'use strict';
// LIVE test (needs network): the DEPLOYED site in real headless Chrome. The old live PI-price checks (OKX/CoinGecko payloads, CORS, "Live price from OKX")
// were removed on 2026-12-14 together with the price box. Usage: node tests/test_live.js [baseUrl]
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), http = require('http');
const BASE = (process.argv[2] || 'https://aivaynhi1999-png.github.io/pi-pioneer-toolkit').replace(/\/+$/, '');
const CHROME = process.env.CHROME_BIN || 'google-chrome';
const PAGES = ['/', '/pi-to-usd/', '/pi-to-vnd/', '/pi-datalab-earnings-guide/', '/pi-profit-loss-calculator/', '/vi/', '/vi/pi-sang-vnd/', '/vi/tinh-lai-lo-pi/'];
let n = 0, failed = 0;
const getJson = (u) => new Promise((res, rej) => http.get(u, (r) => { let b = ''; r.on('data', (c) => b += c); r.on('end', () => res(JSON.parse(b))); }).on('error', rej));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function ok(name, fn) { try { fn(); n++; console.log('ok  ' + name); } catch (e) { failed++; console.error('FAIL ' + name + ': ' + e.message); } }

(async () => {
  const dbg = 9400 + Math.floor(Math.random() * 400);
  const chrome = cp.spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--remote-debugging-port=' + dbg, '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'pitk-live-')), 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 150; i++) { try { targets = await getJson('http://127.0.0.1:' + dbg + '/json'); break; } catch (e) { await sleep(200); } }
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pending = new Map(); let reqs = []; const errors = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Network.requestWillBeSent') reqs.push(m.params.request.url);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
  });
  const send = (method, params) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const ev = async (expr) => { const m = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (m.result.exceptionDetails) throw new Error('eval'); return m.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  const all = [];
  try {
    for (const p of PAGES) {
      reqs = []; errors.length = 0;
      await send('Page.navigate', { url: BASE + p + '?price=0.05' });
      let ready = null;
      for (let i = 0; i < 60; i++) { await sleep(250); try { ready = await ev("document.documentElement.getAttribute('data-ready')"); } catch (e) { /* loading */ } if (ready === '1') break; }
      await sleep(2500); // let any late network calls happen
      const info = await ev("({box: !!document.getElementById('price-now') || !!document.getElementById('price-status') || !!document.querySelector('.kpis'), input: !!document.getElementById('u-price'), lg: !!document.getElementById('linkguard'), conv: (document.getElementById('c-local')||{}).getAttribute ? document.getElementById('c-local').getAttribute('data-raw') : null, txt: document.body.innerText})");
      reqs.forEach((u) => all.push(u));
      ok('LIVE ' + p + ': app ready, no price box, user price input + LinkGuard present, converter uses typed price', () => {
        assert.strictEqual(ready, '1'); assert.strictEqual(info.box, false); assert.ok(info.input && info.lg);
        assert.ok(Number(info.conv) > 0, 'converter raw=' + info.conv);
        assert.ok(!/live price|giá trực tiếp|saved snapshot/i.test(info.txt), 'live-price wording');
        assert.strictEqual(errors.length, 0, errors.join('|'));
      });
      ok('LIVE ' + p + ': 0 requests to okx.com', () => { assert.deepStrictEqual(reqs.filter((u) => /(^|\.)okx\.com$/i.test(new URL(u).hostname)), []); });
    }
    ok('LIVE: no request to okx.com or coingecko on any tested page; only fiat FX is fetched from a third party', () => {
      assert.ok(all.length > 0);
      assert.deepStrictEqual(all.filter((u) => /okx\.com|coingecko/i.test(new URL(u).hostname)), []);
      const hosts = [...new Set(all.filter((u) => /^https?:/.test(u)).map((u) => new URL(u).hostname))].filter((h) => h !== new URL(BASE).hostname);
      assert.ok(hosts.every((h) => h === 'open.er-api.com'), 'third-party hosts: ' + hosts.join(','));
    });
    // sitemap + snapshot file gone
    const sm = await fetch(BASE + '/sitemap.xml'); const xml = await sm.text();
    ok('LIVE: sitemap.xml 200 with 26 URLs', () => { assert.strictEqual(sm.status, 200); assert.strictEqual((xml.match(/<loc>/g) || []).length, 26); });
  } finally { ws.close(); chrome.kill(); }
  console.log(n + ' live tests passed' + (failed ? ' (' + failed + ' FAILED)' : ''));
  if (failed) process.exitCode = 1;
})().catch((e) => { console.error('LIVE TEST CRASH', e); process.exit(1); });
