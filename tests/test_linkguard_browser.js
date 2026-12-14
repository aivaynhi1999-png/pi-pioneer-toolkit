'use strict';
// Real headless-Chrome (CDP) test: LinkGuard safety block visible + correct on EN/VI main pages, no JS errors, no layout overflow
// (desktop 1280px and mobile 375px), and no exchange-promo markers in the rendered DOM.
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const http = require('http');
const { serve } = require('./_browser.js');
const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROME_BIN || 'google-chrome';
const LG_URL = 'https://linkguard0877.pinet.com';
const EXCH = /\/go\/okx|okx\.com\/join|id="cta"|id="radar"|sponsored|lipi-hub|hub-link|okx-funding-radar/;
const PAGES = [
  ['/', 'en', 'home'], ['/pi-to-usd/', 'en', 'converter'], ['/pi-datalab-earnings-guide/', 'en', 'DataLab guide'], ['/pi-profit-loss-calculator/', 'en', 'P/L calculator'],
  ['/vi/', 'vi', 'home'], ['/vi/pi-sang-vnd/', 'vi', 'converter'], ['/vi/huong-dan-thu-nhap-pi-datalab/', 'vi', 'DataLab guide'], ['/vi/tinh-lai-lo-pi/', 'vi', 'P/L calculator']
];
const COPY = { en: 'Suspicious Pi link or phishing site?', vi: 'Nghi ngờ link Pi giả mạo / phishing?' };
let n = 0, failed = 0;
const getJson = (u) => new Promise((res, rej) => http.get(u, (r) => { let b = ''; r.on('data', (c) => b += c); r.on('end', () => res(JSON.parse(b))); }).on('error', rej));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pitk-lg-'));
  cp.execFileSync('node', ['scripts/build.js'], { cwd: ROOT, env: Object.assign({}, process.env, { DIST_DIR: d, SITE_URL: 'https://aivaynhi1999-png.github.io/pi-pioneer-toolkit' }), stdio: 'pipe' });
  const wrap = fs.mkdtempSync(path.join(os.tmpdir(), 'pitk-lgw-')); fs.cpSync(d, path.join(wrap, 'pi-pioneer-toolkit'), { recursive: true });
  const { srv, port } = await serve(wrap);
  const dbg = 9300 + Math.floor(Math.random() * 500);
  const chrome = cp.spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--remote-debugging-port=' + dbg, '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'pitk-chr-')), 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 50; i++) { try { targets = await getJson('http://127.0.0.1:' + dbg + '/json'); break; } catch (e) { await sleep(200); } }
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pending = new Map(); const errors = []; const reqs = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Network.requestWillBeSent') reqs.push(m.params.request.url);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text + ' ' + ((m.params.exceptionDetails.exception || {}).description || ''));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map((a) => a.value || a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/favicon|okx|coingecko|er-api|net::/i.test(m.params.entry.text + ' ' + (m.params.entry.url || ''))) errors.push('log: ' + m.params.entry.text);
  });
  const send = (method, params) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const evalJs = async (expr) => { const m = await send('Runtime.evaluate', { expression: expr, returnByValue: true }); if (m.result.exceptionDetails) throw new Error(JSON.stringify(m.result.exceptionDetails)); return m.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable'); await send('Network.enable');

  const probe = "(() => { const b = document.getElementById('linkguard'); const a = document.getElementById('linkguard-link');" +
    " if (!b || !a) return { found: false };" +
    " const r = b.getBoundingClientRect(), cs = getComputedStyle(b), ar = a.getBoundingClientRect();" +
    " return { found: true, visible: r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden', top: r.top + scrollY, btnH: ar.height, btnW: ar.width," +
    " href: a.getAttribute('href'), rel: a.getAttribute('rel'), target: a.getAttribute('target'), text: b.textContent," +
    " vw: innerWidth, scrollW: document.documentElement.scrollWidth, blockRight: r.right, blockLeft: r.left, btnRight: ar.right," +
    " ready: document.documentElement.getAttribute('data-ready') || document.body.getAttribute('data-ready'), html: document.documentElement.outerHTML }; })()";

  try {
    for (const width of [1280, 375]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 500 });
      for (const [p, lang, kind] of PAGES) {
        errors.length = 0;
        await send('Page.navigate', { url: 'http://127.0.0.1:' + port + '/pi-pioneer-toolkit' + p + '?price=0.05' });
        let r; for (let i = 0; i < 40; i++) { await sleep(150); r = await evalJs(probe); if (r && r.found && r.ready === '1') break; }
        const name = (lang.toUpperCase() + ' ' + kind + ' ' + p + ' @' + width + 'px');
        try {
          assert.ok(r && r.found, 'LinkGuard block missing');
          assert.ok(r.visible && r.btnH >= 36 && r.btnW > 0, 'block/button not visible');
          assert.strictEqual(r.href, LG_URL); assert.strictEqual(r.target, '_blank');
          assert.ok(/\bnoopener\b/.test(r.rel) && /\bnoreferrer\b/.test(r.rel), 'rel=' + r.rel);
          assert.ok(r.text.includes(COPY[lang]), 'copy'); assert.ok(/24/.test(r.text) && /passphrase/i.test(r.text), 'passphrase warning');
          assert.ok(r.scrollW <= r.vw, 'horizontal overflow ' + r.scrollW + '>' + r.vw);
          assert.ok(r.blockLeft >= 0 && r.blockRight <= r.vw + 0.5 && r.btnRight <= r.vw + 0.5, 'block outside viewport');
          assert.ok(r.top < 900, 'block not near top of page: ' + r.top);
          assert.strictEqual(r.ready, '1', 'app JS did not boot');
          assert.ok(!EXCH.test(r.html), 'exchange-promo marker in rendered DOM');
          assert.ok(!/id="price-now"|id="price-status"/.test(r.html), 'price box still rendered');
          assert.deepStrictEqual(reqs.filter((u) => /(^|\.)okx\.com$/i.test(new URL(u).hostname)), [], 'request to okx.com');
          reqs.length = 0;
          assert.strictEqual(errors.length, 0, 'JS errors: ' + errors.join(' | '));
          n++; console.log('ok  ' + name + ': LinkGuard visible, href+rel ok, no overflow, no JS error, no exchange promo');
        } catch (e) { failed++; console.error('FAIL ' + name + ': ' + e.message); }
      }
    }
  } finally { ws.close(); chrome.kill(); srv.close(); }
  console.log(n + ' LinkGuard browser tests passed' + (failed ? ' (' + failed + ' FAILED)' : ''));
  if (failed) process.exitCode = 1;
})().catch((e) => { console.error('LINKGUARD BROWSER TEST CRASH', e); process.exit(1); });
