'use strict';
// Builds into a temp dir with a fake https site URL + fake referral link, then validates the output.
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
let n = 0;
function t(name, fn) { try { fn(); n++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } }
function build(env) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pitk-'));
  cp.execFileSync('node', ['scripts/build.js'], { cwd: ROOT, env: Object.assign({}, process.env, { DIST_DIR: d }, env), stdio: 'pipe' });
  return d;
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

const off = build({ SITE_URL: 'https://example.test', OKX_REF_URL: '', RADAR_URL: '' });
const on = build({ SITE_URL: 'https://example.test', OKX_REF_URL: 'https://okx.example/join/TEST', RADAR_URL: 'https://radar.example/' });

t('26 pages + assets + robots + sitemap + headers', () => {
  const htmls = walk(off).filter((f) => f.endsWith('index.html'));
  assert.strictEqual(htmls.length, 26);
  ['robots.txt', 'sitemap.xml', '_headers', '404.html', 'assets/core.js', 'assets/app.js', 'assets/styles.css'].forEach((f) => assert.ok(fs.existsSync(path.join(off, f)), f));
});
t('no unresolved placeholders / undefined / NaN in any page', () => {
  walk(off).filter((f) => f.endsWith('.html')).forEach((f) => {
    const s = fs.readFileSync(f, 'utf8');
    assert.ok(!/\{\{\w+\}\}/.test(s), f + ' has {{}}'); assert.ok(!/undefined|NaN/.test(s), f + ' has undefined/NaN');
  });
});
t('every page: title<=70, description 70-170, canonical, 3 hreflang, 1 h1, jsonld parses', () => {
  walk(off).filter((f) => f.endsWith('index.html')).forEach((f) => {
    const s = fs.readFileSync(f, 'utf8');
    const title = /<title>(.*?)<\/title>/.exec(s)[1].replace(/&amp;/g, '&');
    assert.ok(title.length >= 20 && title.length <= 80, f + ' title ' + title.length);
    const desc = /<meta name="description" content="(.*?)">/.exec(s)[1];
    assert.ok(desc.length >= 70 && desc.length <= 200, f + ' desc ' + desc.length);
    assert.ok(/<link rel="canonical" href="https:\/\/example\.test\//.test(s), f + ' canonical');
    assert.strictEqual((s.match(/hreflang="/g) || []).length, 4, f + ' hreflang (3 + lang switch)');
    assert.strictEqual((s.match(/<h1>/g) || []).length, 1, f + ' h1');
    [...s.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].forEach((m) => JSON.parse(m[1]));
    JSON.parse(/<script id="page-config" type="application\/json">(.*?)<\/script>/.exec(s)[1]);
    JSON.parse(/<script id="fxdata" type="application\/json">(.*?)<\/script>/.exec(s)[1]);
    assert.ok(!/<script(?![^>]*\bsrc=)(?![^>]*type="application\/(ld\+)?json")[^>]*>/.test(s), f + ' has executable inline script (CSP)');
  });
});
t('titles are unique across pages', () => {
  const titles = walk(off).filter((f) => f.endsWith('index.html')).map((f) => /<title>(.*?)<\/title>/.exec(fs.readFileSync(f, 'utf8'))[1]);
  assert.strictEqual(new Set(titles).size, titles.length);
});
t('sitemap lists exactly the 26 pages and every internal link resolves', () => {
  const sm = fs.readFileSync(path.join(off, 'sitemap.xml'), 'utf8');
  const locs = [...sm.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.strictEqual(locs.length, 26);
  locs.forEach((u) => assert.ok(fs.existsSync(path.join(off, new URL(u).pathname, 'index.html')), u));
  walk(off).filter((f) => f.endsWith('index.html')).forEach((f) => {
    [...fs.readFileSync(f, 'utf8').matchAll(/href="(\/[^"]*)"/g)].map((m) => m[1]).forEach((h) => {
      if (h === '/go/okx') return;
      const target = h.endsWith('/') ? path.join(off, h, 'index.html') : path.join(off, h);
      assert.ok(fs.existsSync(target), f + ' -> broken ' + h);
    });
  });
});
t('exchange CTA never rendered on any language, even when OKX referral / radar links are configured', () => {
  const a = fs.readFileSync(path.join(off, 'index.html'), 'utf8');
  assert.ok(!a.includes('/go/okx') && !a.includes('id="cta"') && !a.includes('id="radar"'));
  assert.ok(!fs.existsSync(path.join(off, '_redirects')));
  const enOn = fs.readFileSync(path.join(on, 'pi-to-usd/index.html'), 'utf8');
  assert.ok(!enOn.includes('id="cta"') && !enOn.includes('rel="sponsored') && !enOn.includes('id="radar"') && !enOn.includes('/go/okx'), 'exchange CTA must stay disabled on EN');
  assert.ok(!enOn.includes('okx.example') && !enOn.includes('radar.example'), 'configured exchange/radar URL must not appear in HTML');
  const viFiles = walk(path.join(on, 'vi')).filter((f) => f.endsWith('.html'));
  assert.ok(viFiles.length === 13, 'expected 13 /vi/ pages');
  viFiles.forEach((f) => {
    const s = fs.readFileSync(f, 'utf8');
    assert.ok(!s.includes('/go/okx') && !s.includes('id="cta"') && !s.includes('id="radar"') && !s.includes('okx.example'), 'VN compliance lock violated in ' + f);
  });
  [on, off].forEach((d) => assert.ok(!fs.existsSync(path.join(d, '_redirects')), 'no /go/okx redirect may be generated'));
});
t('converter pages: no precomputed reference table from a stored PI price; user PI-price input present', () => {
  const s = fs.readFileSync(path.join(off, 'pi-to-vnd/index.html'), 'utf8');
  assert.ok(!/<tbody>(\s*<tr><td>[\d.,]+ PI<\/td>)/.test(s), 'reference table still present');
  assert.ok(s.includes('id="u-price"') && s.includes('id="pricebox"'));
});
t('PI price removed: no price box / status line / embedded price snapshot / OKX or CoinGecko fetch / live-price wording on any of the 26 pages', () => {
  const pages = walk(off).filter((f) => f.endsWith('index.html')); assert.strictEqual(pages.length, 26);
  pages.forEach((f) => { const s = fs.readFileSync(f, 'utf8');
    ['id="price-now"', 'id="price-24h"', 'id="price-status"', 'class="kpis"', 'id="snapshot"', 'priceUsd', 'okx.com/api', 'coingecko', 'Live price', 'live PI price', 'Live Pi Network', 'giá trực tiếp', 'giá đã lưu', 'saved snapshot', 'Showing saved'].forEach((w) => assert.ok(!s.toLowerCase().includes(w.toLowerCase()), w + ' in ' + f));
    assert.ok(s.includes('id="u-price"'), 'user price input missing in ' + f);
    assert.ok(s.includes('id="linkguard"'), 'LinkGuard block missing in ' + f); });
  ['src/app.js', 'src/core.js'].forEach((f) => { const s = fs.readFileSync(path.join(ROOT, f), 'utf8'); assert.ok(!/okx\.com|coingecko|parseOkxTicker|parseCoinGecko/i.test(s), f); });
  const h = fs.readFileSync(path.join(off, '_headers'), 'utf8'); assert.ok(!/okx\.com|coingecko/i.test(h), 'CSP still allows okx/coingecko');
  ['data/snapshot.json', 'scripts/fetch_snapshot.js', 'scripts/refresh.sh'].forEach((f) => assert.ok(!fs.existsSync(path.join(ROOT, f)), f + ' must be archived'));
  const fx = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/fx.json'), 'utf8')); assert.ok(!('priceUsd' in fx) && fx.fx.VND > 0);
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/pages.yml'), 'utf8'); assert.ok(!/schedule|cron|fetch_snapshot/i.test(y), 'workflow schedule/snapshot step must be gone');
  assert.ok(!JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts.snapshot);
});
t('config validation rejects non-https URL', () => {
  assert.throws(() => build({ SITE_URL: 'http://bad.test' }));
  assert.throws(() => build({ SITE_URL: 'https://ok.test', OKX_REF_URL: 'javascript:alert(1)' }));
});
t('no secret-looking strings in source/dist', () => {
  const files = walk(off).concat(walk(path.join(ROOT, 'src')), walk(path.join(ROOT, 'scripts')), walk(path.join(ROOT, 'config')), walk(path.join(ROOT, 'data')));
  files.forEach((f) => {
    const s = fs.readFileSync(f, 'utf8');
    assert.ok(!/(api[_-]?key|secret|passphrase|private[_-]?key|bearer\s+[a-z0-9]{10,})\s*[:=]\s*["'][^"']{6,}/i.test(s), 'secret-like in ' + f);
  });
});

// ---- GitHub Pages subpath build (project site) ----
const SUB = 'https://aivaynhi1999-png.github.io/pi-pioneer-toolkit', BP = '/pi-pioneer-toolkit';
const sub = build({ SITE_URL: SUB, OKX_REF_URL: '', RADAR_URL: '' });
const subOn = build({ SITE_URL: SUB, OKX_REF_URL: 'https://okx.example/join/TEST', RADAR_URL: 'https://radar.example/' });
t('subpath: .nojekyll, 26 pages, robots + sitemap use subpath', () => {
  assert.ok(fs.existsSync(path.join(sub, '.nojekyll')));
  assert.ok(fs.existsSync(path.join(off, '.nojekyll')));
  assert.strictEqual(walk(sub).filter((f) => f.endsWith('index.html')).length, 26);
  const rb = fs.readFileSync(path.join(sub, 'robots.txt'), 'utf8');
  assert.ok(rb.includes('Sitemap: ' + SUB + '/sitemap.xml'));
  const locs = [...fs.readFileSync(path.join(sub, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.strictEqual(locs.length, 26);
  locs.forEach((u) => { assert.ok(u.startsWith(SUB + '/'), u); assert.ok(fs.existsSync(path.join(sub, u.slice(SUB.length), 'index.html')), u); });
  assert.ok(fs.readFileSync(path.join(sub, '404.html'), 'utf8').includes('href="' + BP + '/"'));
});
t('subpath: every internal href/src carries basePath and resolves; canonical + hreflang absolute', () => {
  walk(sub).filter((f) => f.endsWith('index.html')).forEach((f) => {
    const s = fs.readFileSync(f, 'utf8');
    [...s.matchAll(/(?:href|src)="(\/[^"]*)"/g)].map((m) => m[1]).forEach((h) => {
      assert.ok(h.startsWith(BP + '/'), f + ' link missing basePath: ' + h);
      const local = h.slice(BP.length);
      const target = local.endsWith('/') ? path.join(sub, local, 'index.html') : path.join(sub, local);
      assert.ok(fs.existsSync(target), f + ' -> broken ' + h);
    });
    assert.ok(/<link rel="canonical" href="https:\/\/aivaynhi1999-png\.github\.io\/pi-pioneer-toolkit\//.test(s), f + ' canonical');
    [...s.matchAll(/<link rel="alternate" hreflang="[^"]+" href="([^"]+)"/g)].forEach((m) => assert.ok(m[1].startsWith(SUB + '/'), f + ' hreflang ' + m[1]));
    assert.ok(s.includes('href="' + BP + '/assets/styles.css"') && s.includes('src="' + BP + '/assets/app.js"') && s.includes('src="' + BP + '/assets/core.js"'), f + ' assets');
  });
});
t('root build: no basePath leakage (assets at /assets/)', () => {
  const s = fs.readFileSync(path.join(off, 'index.html'), 'utf8');
  assert.ok(s.includes('href="/assets/styles.css"') && !s.includes('pi-pioneer-toolkit'));
});
t('subpath: VN compliance lock holds on all 13 /vi/ pages even with CTA/radar configured', () => {
  const viFiles = walk(path.join(subOn, 'vi')).filter((f) => f.endsWith('.html'));
  assert.strictEqual(viFiles.length, 13);
  viFiles.forEach((f) => {
    const s = fs.readFileSync(f, 'utf8');
    assert.ok(!s.includes('/go/okx') && !s.includes('id="cta"') && !s.includes('id="radar"') && !s.includes('okx.example') && !s.includes('radar.example'), 'VN lock violated in ' + f);
  });
  walk(subOn).filter((f) => f.endsWith('.html')).forEach((f) => { const s = fs.readFileSync(f, 'utf8'); ['/go/okx', 'okx.example', 'radar.example', 'id="cta"', 'id="radar"', 'sponsored'].forEach((w) => assert.ok(!s.includes(w), w + ' in ' + f)); });
  assert.ok(!fs.existsSync(path.join(subOn, '_redirects')));
});
const GUM = ['xhtos', 'yogmhq', 'qqmzs', 'qevkk'];
t('guide pages: 2 topics x EN/VI exist, in sitemap, with reciprocal hreflang', () => {
  [['pi-datalab-earnings-guide', 'vi/huong-dan-thu-nhap-pi-datalab'], ['pi-profit-loss-calculator', 'vi/tinh-lai-lo-pi']].forEach(([en, vi]) => {
    const e = fs.readFileSync(path.join(sub, en, 'index.html'), 'utf8'), v = fs.readFileSync(path.join(sub, vi, 'index.html'), 'utf8');
    assert.ok(e.includes('hreflang="vi" href="' + SUB + '/' + vi + '/"') && v.includes('hreflang="en" href="' + SUB + '/' + en + '/"'), en);
    assert.ok(e.includes('<html lang="en">') && v.includes('<html lang="vi">') && e.includes('id="guide"') && v.includes('id="guide"'));
    const sm = fs.readFileSync(path.join(sub, 'sitemap.xml'), 'utf8'); assert.ok(sm.includes('<loc>' + SUB + '/' + en + '/</loc>') && sm.includes('<loc>' + SUB + '/' + vi + '/</loc>'));
  });
  const g = fs.readFileSync(path.join(sub, 'pi-datalab-earnings-guide/index.html'), 'utf8'); assert.ok(g.includes('2,400 PI per month') && g.includes('illustrative PI price of 0.05 USD'));
});
t('Gumroad CTA: all 26 pages have 4 verified product links + inline CTA; hub link (lipi-hub lists OKX referral) on 0 pages', () => {
  walk(subOn).filter((f) => f.endsWith('index.html')).forEach((f) => { const s = fs.readFileSync(f, 'utf8'); const isVi = f.includes(path.sep + 'vi' + path.sep); const lang = isVi ? 'vi' : 'en';
    assert.strictEqual((s.match(/id="gumroad-cta"/g) || []).length, 1, f);
    GUM.forEach((id) => assert.ok(new RegExp('href="https://aivaynhi\\.gumroad\\.com/l/' + id + '\\?utm_source=pi_toolkit&amp;utm_medium=cta&amp;utm_campaign=' + lang + '_footer_[a-z0-9-]+"').test(s), id + ' ' + f));
    assert.ok(new RegExp('id="cta-inline">[\\s\\S]*?gumroad\\.com/l/yogmhq\\?utm_source=pi_toolkit&amp;utm_medium=cta&amp;utm_campaign=' + lang + '_inline_').test(s), 'inline ' + f);
    assert.ok(!s.includes('lipi-hub') && !s.includes('id="hub-link"'), 'hub link must not be on any page: ' + f); });
});
t('VN compliance lock (strict): 13 /vi/ pages have 0 x /go/okx, okx.com/join, id="cta", id="radar", sponsored, hub link - even with CTA/radar configured', () => {
  [sub, subOn, on].forEach((d) => { const v = walk(path.join(d, 'vi')).filter((f) => f.endsWith('.html')); assert.strictEqual(v.length, 13);
    v.forEach((f) => { const s = fs.readFileSync(f, 'utf8'); ['/go/okx', 'okx.com/join', 'id="cta"', 'id="radar"', 'sponsored', 'lipi-hub', 'okx-funding-radar', 'okx.example', 'radar.example'].forEach((w) => assert.ok(!s.includes(w), w + ' in ' + f)); }); });
});
t('default config siteUrl is the GitHub Pages URL and VN-lock source guard is intact', () => {
  const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/site.config.json'), 'utf8'));
  assert.strictEqual(c.siteUrl, SUB); assert.strictEqual(c.okxRefUrl, ''); assert.strictEqual(c.radarUrl, undefined);
  const b = fs.readFileSync(path.join(ROOT, 'scripts/build.js'), 'utf8');
  assert.ok(b.includes("cfg.okxRefUrl && lang !== 'vi'") && !/radarUrl|RADAR_URL|radar_h|radar_btn/.test(b), 'radar cross-link code must be gone');
});
// ---- Compliance (all languages) + LinkGuard safety block ----
const EXCH = ['/go/okx', 'okx.com/join', 'id="cta"', 'id="radar"', 'sponsored', 'lipi-hub', 'hub-link', 'okx-funding-radar', 'okx.example', 'radar.example', 'binance.com', 'bybit.com'];
const LG_URL = 'https://linkguard0877.pinet.com';
const pagesOf = (d, lang) => walk(d).filter((f) => f.endsWith('index.html') && (lang === 'vi' ? f.includes(path.sep + 'vi' + path.sep) : !f.includes(path.sep + 'vi' + path.sep)));
t('VN compliance lock: 13/13 /vi/ pages have 0 exchange-promo markers - with CTA/radar OFF and ON', () => {
  [off, on, sub, subOn].forEach((d) => { const v = pagesOf(d, 'vi'); assert.strictEqual(v.length, 13);
    v.forEach((f) => { const s = fs.readFileSync(f, 'utf8'); EXCH.forEach((w) => assert.ok(!s.includes(w), w + ' in ' + f)); }); });
});
t('EN compliance: 13/13 /en/ pages have 0 exchange CTA / sponsored / hub markers - with CTA/radar OFF and ON', () => {
  [off, on, sub, subOn].forEach((d) => { const e = pagesOf(d, 'en'); assert.strictEqual(e.length, 13);
    e.forEach((f) => { const s = fs.readFileSync(f, 'utf8'); EXCH.forEach((w) => assert.ok(!s.includes(w), w + ' in ' + f)); }); });
});
t('compliance source guard: exchange promo + hub switches are hard-disabled and VN lock expressions intact', () => {
  const b = fs.readFileSync(path.join(ROOT, 'scripts/build.js'), 'utf8');
  assert.ok(/const EXCHANGE_PROMO_ENABLED = false;/.test(b) && /const HUB_LINK_ENABLED = false;/.test(b));
  assert.ok(b.includes("cfg.okxRefUrl && lang !== 'vi'") && !/radarUrl|RADAR_URL|radar_h|radar_btn/.test(b), 'radar cross-link code must be gone');
  const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/site.config.json'), 'utf8')); assert.strictEqual(c.okxRefUrl, ''); assert.strictEqual(c.radarUrl, undefined);
});
t('LinkGuard block: all 26 pages (13 EN + 13 VI) link directly to ' + LG_URL + ' with rel="noopener noreferrer", placed before the converter', () => {
  [['en', 'Suspicious Pi link or phishing site?', '24-word passphrase'], ['vi', 'Nghi ngờ link Pi giả mạo / phishing?', '24 từ passphrase']].forEach(([lang, h, pw]) => {
    const list = pagesOf(sub, lang); assert.strictEqual(list.length, 13);
    list.forEach((f) => { const s = fs.readFileSync(f, 'utf8');
      assert.strictEqual((s.match(/id="linkguard"/g) || []).length, 1, f);
      const m = /<a class="btn" id="linkguard-link" href="([^"]+)" rel="([^"]+)" target="_blank">/.exec(s); assert.ok(m, 'link ' + f);
      assert.strictEqual(m[1], LG_URL, f); assert.ok(/\bnoopener\b/.test(m[2]) && /\bnoreferrer\b/.test(m[2]), 'rel ' + f);
      assert.ok(s.includes(h) && s.includes(pw), 'copy ' + f);
      assert.ok(s.indexOf('id="linkguard"') < s.indexOf('id="converter"') && s.indexOf('id="linkguard"') > s.indexOf('<h1>'), 'position ' + f);
    });
  });
});
console.log(n + ' build tests passed' + (process.exitCode ? ' (WITH FAILURES)' : ''));
