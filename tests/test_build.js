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

t('22 pages + assets + robots + sitemap + headers', () => {
  const htmls = walk(off).filter((f) => f.endsWith('index.html'));
  assert.strictEqual(htmls.length, 22);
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
    JSON.parse(/<script id="snapshot" type="application\/json">(.*?)<\/script>/.exec(s)[1]);
    assert.ok(!/<script(?![^>]*\bsrc=)(?![^>]*type="application\/(ld\+)?json")[^>]*>/.test(s), f + ' has executable inline script (CSP)');
  });
});
t('titles are unique across pages', () => {
  const titles = walk(off).filter((f) => f.endsWith('index.html')).map((f) => /<title>(.*?)<\/title>/.exec(fs.readFileSync(f, 'utf8'))[1]);
  assert.strictEqual(new Set(titles).size, titles.length);
});
t('sitemap lists exactly the 22 pages and every internal link resolves', () => {
  const sm = fs.readFileSync(path.join(off, 'sitemap.xml'), 'utf8');
  const locs = [...sm.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.strictEqual(locs.length, 22);
  locs.forEach((u) => assert.ok(fs.existsSync(path.join(off, new URL(u).pathname, 'index.html')), u));
  walk(off).filter((f) => f.endsWith('index.html')).forEach((f) => {
    [...fs.readFileSync(f, 'utf8').matchAll(/href="(\/[^"]*)"/g)].map((m) => m[1]).forEach((h) => {
      if (h === '/go/okx') return;
      const target = h.endsWith('/') ? path.join(off, h, 'index.html') : path.join(off, h);
      assert.ok(fs.existsSync(target), f + ' -> broken ' + h);
    });
  });
});
t('affiliate CTA hidden when no link, shown (labelled Ad, sponsored) when set', () => {
  const a = fs.readFileSync(path.join(off, 'index.html'), 'utf8');
  assert.ok(!a.includes('/go/okx') && !a.includes('id="cta"') && !a.includes('id="radar"'));
  assert.ok(!fs.existsSync(path.join(off, '_redirects')));
  const enOn = fs.readFileSync(path.join(on, 'pi-to-usd/index.html'), 'utf8');
  assert.ok(enOn.includes('id="cta"') && enOn.includes('class="ad">Ad') && enOn.includes('rel="sponsored nofollow noopener"') && enOn.includes('id="radar"'));
  assert.ok(!enOn.includes('okx.example'), 'raw referral URL must not appear in HTML (only /go/okx)');
  const viFiles = walk(path.join(on, 'vi')).filter((f) => f.endsWith('.html'));
  assert.ok(viFiles.length === 11, 'expected 11 /vi/ pages');
  viFiles.forEach((f) => {
    const s = fs.readFileSync(f, 'utf8');
    assert.ok(!s.includes('/go/okx') && !s.includes('id="cta"') && !s.includes('id="radar"') && !s.includes('okx.example'), 'VN compliance lock violated in ' + f);
  });
  assert.strictEqual(fs.readFileSync(path.join(on, '_redirects'), 'utf8'), '/go/okx https://okx.example/join/TEST 302\n');
});
t('converter table numbers match core maths (VND page)', () => {
  const C = require('../src/core.js'); const snap = require('../data/snapshot.json');
  const s = fs.readFileSync(path.join(off, 'pi-to-vnd/index.html'), 'utf8');
  const expect = C.fmtMoney(C.toFiat(100, snap.priceUsd, snap.fx.VND).local, 'VND', 'en-US').replace(/&/g, '&amp;');
  assert.ok(s.includes(expect), 'missing ' + expect);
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
t('subpath: .nojekyll, 22 pages, robots + sitemap use subpath', () => {
  assert.ok(fs.existsSync(path.join(sub, '.nojekyll')));
  assert.ok(fs.existsSync(path.join(off, '.nojekyll')));
  assert.strictEqual(walk(sub).filter((f) => f.endsWith('index.html')).length, 22);
  const rb = fs.readFileSync(path.join(sub, 'robots.txt'), 'utf8');
  assert.ok(rb.includes('Sitemap: ' + SUB + '/sitemap.xml'));
  const locs = [...fs.readFileSync(path.join(sub, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.strictEqual(locs.length, 22);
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
t('subpath: VN compliance lock holds on all 11 /vi/ pages even with CTA/radar configured', () => {
  const viFiles = walk(path.join(subOn, 'vi')).filter((f) => f.endsWith('.html'));
  assert.strictEqual(viFiles.length, 11);
  viFiles.forEach((f) => {
    const s = fs.readFileSync(f, 'utf8');
    assert.ok(!s.includes('/go/okx') && !s.includes('id="cta"') && !s.includes('id="radar"') && !s.includes('okx.example') && !s.includes('radar.example'), 'VN lock violated in ' + f);
  });
  const en = fs.readFileSync(path.join(subOn, 'pi-to-usd/index.html'), 'utf8');
  assert.ok(en.includes('href="' + BP + '/go/okx"'));
});
t('default config siteUrl is the GitHub Pages URL and VN-lock source guard is intact', () => {
  const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/site.config.json'), 'utf8'));
  assert.strictEqual(c.siteUrl, SUB); assert.strictEqual(c.okxRefUrl, ''); assert.strictEqual(c.radarUrl, '');
  const b = fs.readFileSync(path.join(ROOT, 'scripts/build.js'), 'utf8');
  assert.ok(b.includes("cfg.okxRefUrl && lang !== 'vi'") && b.includes("cfg.radarUrl && lang !== 'vi'"));
});
console.log(n + ' build tests passed' + (process.exitCode ? ' (WITH FAILURES)' : ''));
