'use strict';
// Real-browser (headless Chrome) test of the built site. The PI price is typed by the visitor (?price=), nothing is loaded from a price snapshot.
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { serve, dump, raw, text } = require('./_browser.js');
const ROOT = path.join(__dirname, '..'); const fx = require('../data/fx.json'); const C = require('../src/core.js');
const P = 0.05; // example price the visitor types
let n = 0;
function t(name, fn) { try { fn(); n++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } }
const near = (a, b, eps) => assert.ok(Math.abs(a - b) <= (eps || 1e-6 * Math.max(1, Math.abs(b))), a + ' != ' + b);
(async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pitk-dom-'));
  cp.execFileSync('node', ['scripts/build.js'], { cwd: ROOT, env: Object.assign({}, process.env, { DIST_DIR: d, SITE_URL: 'https://example.test' }), stdio: 'pipe' });
  const { srv, port } = await serve(d); const base = 'http://127.0.0.1:' + port;
  try {
    const home = await dump(base + '/?price=' + P);
    t('EN home: JS booted (data-ready) and no NaN/undefined in body', () => {
      assert.ok(/data-ready="1"/.test(home)); const body = home.slice(home.indexOf('<body')); assert.ok(!/NaN|undefined|\[object/.test(body));
    });
    t('EN home: no price box / status line; user PI-price input present', () => {
      assert.ok(!/id="price-now"|id="price-status"|class="kpis"/.test(home)); assert.ok(/id="u-price"/.test(home));
    });
    t('EN home: converter default 100 PI in USD = 100*typed price', () => { near(Number(raw(home, 'c-local')), 100 * P); });
    t('EN home: DataLab estimator (10 PI x 6/h x 2h x 20d, -20%)', () => {
      near(Number(raw(home, 'e-tasks')), 240); near(Number(raw(home, 'e-pi')), 2400);
      near(Number(raw(home, 'e-usd-now')), 2400 * P, 1e-6); near(Number(raw(home, 'e-usd-after')), 2400 * P * 0.8, 1e-6);
      near(Number(raw(home, 'e-hour')), 2400 * P / 40, 1e-6);
    });
    t('EN home: price-risk table renders 8 rows', () => { const tb = /<tbody id="e-rows">(.*?)<\/tbody>/s.exec(home)[1]; assert.strictEqual((tb.match(/<tr>/g) || []).length, 8); });
    t('EN home: P/L (1000 PI @ 0.1)', () => { near(Number(raw(home, 'p-pnl')), 1000 * P - 100, 1e-6); near(Number(raw(home, 'p-pct')), (P - 0.1) / 0.1 * 100, 1e-6); });
    const empty = await dump(base + '/');
    t('EN home: without a typed PI price nothing is computed from a stored price (invalid hint, no numbers)', () => {
      assert.ok(/data-ready="1"/.test(empty)); assert.strictEqual(raw(empty, 'c-local'), ''); assert.strictEqual(raw(empty, 'p-pnl'), '');
      assert.ok(!/NaN|undefined/.test(empty.slice(empty.indexOf('<body'))));
    });

    const vi = await dump(base + '/vi/pi-sang-vnd/?amt=250&price=' + P);
    t('VI VND page: amt=250 query -> 250*typed price*VND rate', () => { const v = Number(raw(vi, 'c-local')); assert.ok(v > 0); near(v / (250 * P * fx.fx.VND), 1, 0.05); });
    t('VI VND page: Vietnamese UI + VND preselected + no NaN', () => {
      assert.ok(/lang="vi"/.test(vi)); assert.ok(/<option value="VND" selected(="")?>/.test(vi)); assert.ok(/Số lượng \(PI\)/.test(vi));
      assert.ok(!/NaN|undefined/.test(vi.slice(vi.indexOf('<body'))));
    });
    const inr = await dump(base + '/pi-to-inr/?amt=10&price=' + P);
    t('EN INR page: 10 PI -> INR', () => { const v = Number(raw(inr, 'c-local')); assert.ok(v > 0); near(v / (10 * P * fx.fx.INR), 1, 0.05); });
    const ge = await dump(base + '/pi-datalab-earnings-guide/?price=' + P);
    t('EN guide page: calculator works (2,400 PI), 4 Gumroad cards + inline CTA rendered, NO hub link', () => { assert.ok(/data-ready="1"/.test(ge)); near(Number(raw(ge, 'e-pi')), 2400);
      assert.strictEqual((ge.match(/class="prod"/g) || []).length, 4); assert.ok(!/hub-link|lipi-hub|\/go\/okx|okx\.com\/join|id="cta"|id="radar"|sponsored/.test(ge)) && assert.ok(/id="cta-inline"/.test(ge)); assert.ok(!/NaN|undefined/.test(ge.slice(ge.indexOf('<body')))); });
    const gv = await dump(base + '/vi/tinh-lai-lo-pi/?price=' + P);
    t('VI P/L guide: P/L maths in browser, 4 Gumroad cards, NO hub / exchange links', () => { assert.ok(/data-ready="1"/.test(gv) && /lang="vi"/.test(gv)); near(Number(raw(gv, 'p-pnl')), 1000 * P - 100, 1e-6);
      assert.strictEqual((gv.match(/class="prod"/g) || []).length, 4); assert.ok(!/hub-link|lipi-hub|\/go\/okx|okx\.com\/join|id="cta"|id="radar"/.test(gv)); });
    const bad = await dump(base + '/?amt=abc&cur=ZZZ&price=' + P);
    t('bad query params are ignored safely (no crash, default 100 PI)', () => { assert.ok(/data-ready="1"/.test(bad)); near(Number(raw(bad, 'c-local')), 100 * P); });
    const badp = await dump(base + '/?price=-3');
    t('negative/zero price query is ignored (no numbers computed)', () => { assert.ok(/data-ready="1"/.test(badp)); assert.strictEqual(raw(badp, 'c-local'), ''); });
    const xss = await dump(base + '/?amt=%22%3E%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E&cur=%3Cb%3E&price=%3Cimg%3E');
    t('XSS-style query params do not inject markup', () => { assert.ok(!/<img src="?x/.test(xss) && !/<img>/.test(xss.slice(xss.indexOf('<body')).replace(/placeholder="[^"]*"/g, ''))); assert.ok(/data-ready="1"/.test(xss)); });
  } finally { srv.close(); }
  console.log(n + ' DOM tests passed' + (process.exitCode ? ' (WITH FAILURES)' : ''));
})().catch((e) => { console.error('DOM TEST CRASH', e.message); process.exit(1); });
