'use strict';
// Static site generator. Output: dist/ (rebuildable; upload dist/ to Cloudflare Pages / GitHub Pages).
// Usage: node scripts/build.js   (env SITE_URL / OKX_REF_URL override config/site.config.json)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const core = require('../src/core.js');
const DIST = process.env.DIST_DIR || path.join(ROOT, 'dist');

const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cfg = JSON.parse(rd('config/site.config.json'));
if (process.env.SITE_URL) cfg.siteUrl = process.env.SITE_URL;
if (process.env.OKX_REF_URL) cfg.okxRefUrl = process.env.OKX_REF_URL;
cfg.siteUrl = cfg.siteUrl.replace(/\/+$/, '');
const basePath = new URL(cfg.siteUrl).pathname.replace(/\/+$/, ''); // '' for root domain, '/pi-pioneer-toolkit' on GitHub Pages
const URL_RE = /^https:\/\/[^\s"'<>]+$/;
['siteUrl', 'okxRefUrl'].forEach((k) => { if (cfg[k] && !URL_RE.test(cfg[k])) throw new Error('config ' + k + ' must be an https URL'); });
if (cfg.cfBeaconToken && !/^[a-f0-9]{16,64}$/i.test(cfg.cfBeaconToken)) throw new Error('cfBeaconToken looks invalid');

// Fiat exchange rates only. The PI price snapshot (OKX PI-USDT) was removed on 2026-12-14 (OKX API Agreement 9.3(b)/9.4 review):
// visitors type their own PI price; nothing fetches or stores a PI price.
const fxData = JSON.parse(rd('data/fx.json'));
const buildDate = '2026-12-14';

const L = {
  en: {
    locale: 'en-US', brand: 'Pi Pioneer Toolkit', navHome: 'DataLab calculator', navConv: 'Converters',
    altLabel: 'Tiếng Việt',
    h_price: 'Your PI price', lbl_price: 'PI price you want to use (USD per PI)', ph_price: 'e.g. 0.05',
    price_note: 'Type the PI price you want to calculate with. This site does not fetch or show any market price.',
    h_conv: 'PI converter', lbl_amount: 'Amount (PI)', lbl_currency: 'Currency', lbl_value: 'Value', lbl_rate: 'Rate',
    h_dl: 'Pi DataLab earnings & price-risk estimator',
    dl_note: 'Every number below is YOUR input - this tool assumes no reward rate. Enter the PI amount shown on a task before you accept it.',
    dl_example: 'Pre-filled values are placeholders for the maths only (not real DataLab rates).',
    lbl_reward: 'Reward per task (PI)', lbl_tph: 'Tasks per hour', lbl_hpd: 'Hours per day', lbl_dpm: 'Days per month',
    lbl_change: 'PI price change before you sell (%)', lbl_fee: 'Fees / haircut (%)',
    out_tasks: 'Tasks per month', out_pi: 'PI earned per month (net)', out_usd_now: 'Value at the PI price you entered',
    out_usd_after: 'Value after price change (difference)', out_hour: 'USD per hour (at the PI price you entered)', out_local: 'After price change, in selected currency',
    h_scen: 'Price-risk table (what if PI moves before you sell?)', th_shock: 'PI price move', th_price: 'Price (USD)', th_value: 'Value (USD)', th_delta: 'Change (USD)',
    btn_csv: 'Download table (CSV)',
    h_pnl: 'Holdings profit / loss', lbl_hold: 'PI held', lbl_cost: 'Average buy price (USD per PI)',
    out_value: 'Current value', out_costtotal: 'Cost basis', out_pnl: 'Profit / loss',
    h_faq: 'FAQ', h_sources: 'Sources', 
    disclaimer: 'Educational calculators, not financial advice. Independent project, not affiliated with or endorsed by Pi Network / Pi Core Team. The PI price is whatever you type in; fiat rates come from a public exchange-rate API. Results are estimates.',
    privacy: 'No cookies, no accounts, no data stored. Calculations run in your browser; fiat exchange rates are fetched directly from open.er-api.com; no PI price is fetched.',
    cta_h: 'Trade PI', cta_text: 'PI/USDT spot trading opened on OKX on 20 Feb 2025 (per OKX announcement). OKX is not available in every country - check eligibility and local rules first. Crypto is risky.',
    cta_btn: 'Open OKX (referral link)', ad: 'Ad',
    seoLead: 'How to use the converter',
    th_pi: 'PI', th_in: 'Value in',
    other: 'Other converters', home_links: 'Quick converters',
    status: { invalid: 'Enter your PI price and check your inputs' },
    homeTitle: 'Pi DataLab Earnings Calculator & PI Price-Risk Tool (Free)',
    homeDesc: 'Free Pi DataLab earnings calculator: enter your own task reward, speed and hours, then see monthly PI, USD value and what a PI price drop does. Uses the PI price you enter, with converter and P/L.',
    homeH1: 'Pi DataLab earnings calculator & PI price-risk tool',
    homeIntro: 'Pi DataLab pays verified Pioneers in PI - so your real income depends on the PI price on the day you sell. Model it with your own numbers.',
    convTitle: 'PI to {C} Converter - Pi Network Value in {N}',
    convDesc: 'Convert Pi (PI) to {N} ({C}) with the PI price you enter. Includes a reference table for 1 to 10,000 PI and a DataLab earnings calculator.',
    convH1: 'PI to {C} converter ({N})',
    convIntro: 'Enter your own PI price in USD, then convert Pi (PI) to {N}. Type an amount of PI, or use the links below.',
    faq: [
      ['What is Pi DataLab?', 'According to CryptoBriefing (12 Dec 2026), Pi Network released a beta of Pi DataLab, a platform connecting businesses and AI developers with people who supply human input such as labeling and evaluating AI output. Verified Pioneers can earn PI or other Pi ecosystem tokens. No tasks were available when the beta went live.'],
      ['What reward rate does the calculator assume?', 'None. Reward per task, speed and hours are all your inputs. Use the amount shown on a task before you accept it.'],
      ['Why does the PI price matter for DataLab income?', 'AInvest (12 Dec 2026) notes that pay is denominated in PI, so the worker carries price risk between earning and selling. At 0.054 USD per PI a 100-PI task is about 5.40 USD; a 20% drop before selling cuts it to about 4.32 USD. The price-risk table above lets you test this.'],
      ['Where does the PI price come from?', 'From you. This site does not fetch, store or display any PI market price; you type the PI price in USD that you want to calculate with. Fiat exchange rates come from open.er-api.com. Nothing is guaranteed to be tradable at any price.'],
      ['Is this affiliated with Pi Network?', 'No. It is an independent calculator.']
    ],
    sources: [
      ['CryptoBriefing - Pi Network launches DataLab beta (12 Dec 2026)', 'https://cryptobriefing.com/pi-network-datalab-beta-pi-token-rises/'],
      ['AInvest - Pi Network pays its data workers in Pi (12 Dec 2026)', 'https://www.ainvest.com/news/pi-network-pays-its-data-workers-in-pi-not-dollars-who-absorbs-the-risk-2612/'],
      ['OKX - OKX to list PI for spot trading', 'https://www.okx.com/help/okx-to-list-pi-pi-network-for-spot-trading'],
      ['Exchange rates by open.er-api.com', 'https://www.exchangerate-api.com/docs/free']
    ]
  },
  vi: {
    locale: 'vi-VN', brand: 'Bộ công cụ Pi Pioneer', navHome: 'Máy tính DataLab', navConv: 'Quy đổi',
    altLabel: 'English',
    h_price: 'Giá PI của bạn', lbl_price: 'Giá PI bạn muốn dùng (USD mỗi PI)', ph_price: 'ví dụ 0,05',
    price_note: 'Nhập giá PI bạn muốn dùng để tính. Trang này không tải hay hiển thị giá thị trường nào.',
    h_conv: 'Quy đổi PI', lbl_amount: 'Số lượng (PI)', lbl_currency: 'Tiền tệ', lbl_value: 'Giá trị', lbl_rate: 'Tỷ giá',
    h_dl: 'Ước tính thu nhập Pi DataLab & rủi ro giá PI',
    dl_note: 'Mọi con số bên dưới là DỮ LIỆU BẠN NHẬP - công cụ không giả định mức thưởng nào. Hãy nhập số PI hiển thị trên nhiệm vụ trước khi nhận.',
    dl_example: 'Giá trị điền sẵn chỉ là số minh họa phép tính (không phải mức thưởng thật của DataLab).',
    lbl_reward: 'Thưởng mỗi nhiệm vụ (PI)', lbl_tph: 'Số nhiệm vụ mỗi giờ', lbl_hpd: 'Số giờ mỗi ngày', lbl_dpm: 'Số ngày mỗi tháng',
    lbl_change: 'Giá PI thay đổi trước khi bán (%)', lbl_fee: 'Phí / hao hụt (%)',
    out_tasks: 'Số nhiệm vụ mỗi tháng', out_pi: 'PI nhận mỗi tháng (ròng)', out_usd_now: 'Giá trị theo giá PI bạn nhập',
    out_usd_after: 'Giá trị sau biến động giá (chênh lệch)', out_hour: 'USD mỗi giờ (theo giá PI bạn nhập)', out_local: 'Sau biến động giá, theo tiền tệ đã chọn',
    h_scen: 'Bảng rủi ro giá (nếu PI biến động trước khi bạn bán?)', th_shock: 'Biến động giá PI', th_price: 'Giá (USD)', th_value: 'Giá trị (USD)', th_delta: 'Chênh lệch (USD)',
    btn_csv: 'Tải bảng (CSV)',
    h_pnl: 'Lãi / lỗ khoản PI đang giữ', lbl_hold: 'Số PI đang giữ', lbl_cost: 'Giá mua trung bình (USD mỗi PI)',
    out_value: 'Giá trị hiện tại', out_costtotal: 'Vốn gốc', out_pnl: 'Lãi / lỗ',
    h_faq: 'Câu hỏi thường gặp', h_sources: 'Nguồn',
    disclaimer: 'Công cụ tính toán mang tính giáo dục, không phải lời khuyên đầu tư. Dự án độc lập, không liên kết hay được bảo trợ bởi Pi Network / Pi Core Team. Giá PI là giá bạn tự nhập; tỷ giá tiền tệ lấy từ API tỷ giá công khai. Kết quả chỉ là ước tính.',
    privacy: 'Không cookie, không tài khoản, không lưu dữ liệu. Phép tính chạy trên trình duyệt của bạn; tỷ giá tiền tệ được tải từ open.er-api.com; không tải giá PI.',
    cta_h: 'Giao dịch PI', cta_text: 'Cặp PI/USDT giao ngay mở giao dịch trên OKX ngày 20/02/2025 (theo thông báo của OKX). OKX không khả dụng ở mọi quốc gia - hãy kiểm tra điều kiện và quy định địa phương trước. Tiền mã hóa có rủi ro cao.',
    cta_btn: 'Mở OKX (link giới thiệu)', ad: 'Quảng cáo',
    seoLead: 'Cách dùng phần quy đổi',
    th_pi: 'PI', th_in: 'Giá trị theo',
    other: 'Quy đổi sang tiền tệ khác', home_links: 'Quy đổi nhanh',
    status: { invalid: 'Hãy nhập giá PI và kiểm tra lại số đã nhập' },
    homeTitle: 'Máy tính thu nhập Pi DataLab & rủi ro giá PI (miễn phí)',
    homeDesc: 'Máy tính thu nhập Pi DataLab miễn phí: nhập mức thưởng, tốc độ và số giờ của bạn để xem PI mỗi tháng, giá trị USD và tác động khi giá PI giảm. Dùng giá PI bạn tự nhập, có quy đổi và tính lãi/lỗ.',
    homeH1: 'Máy tính thu nhập Pi DataLab & rủi ro giá PI',
    homeIntro: 'Pi DataLab trả thưởng bằng PI cho Pioneer đã xác minh - nên thu nhập thật phụ thuộc giá PI vào ngày bạn bán. Hãy mô phỏng bằng số liệu của chính bạn.',
    convTitle: 'Quy đổi PI sang {C} - Giá trị Pi Network theo {N}',
    convDesc: 'Quy đổi Pi (PI) sang {N} ({C}) theo giá PI bạn tự nhập. Có bảng tham khảo từ 1 đến 10.000 PI và máy tính thu nhập DataLab.',
    convH1: 'Quy đổi PI sang {C} ({N})',
    convIntro: 'Nhập giá PI theo USD của riêng bạn, rồi quy đổi Pi (PI) sang {N}. Nhập số PI hoặc xem các liên kết bên dưới.',
    faq: [
      ['Pi DataLab là gì?', 'Theo CryptoBriefing (12/12/2026), Pi Network đã ra mắt bản beta Pi DataLab - nền tảng kết nối doanh nghiệp và nhà phát triển AI với người cung cấp đầu vào của con người như gắn nhãn và đánh giá kết quả AI. Pioneer đã xác minh danh tính có thể nhận PI hoặc token khác trong hệ sinh thái Pi. Khi beta mở chưa có nhiệm vụ nào.'],
      ['Máy tính giả định mức thưởng bao nhiêu?', 'Không giả định gì. Thưởng mỗi nhiệm vụ, tốc độ và số giờ đều do bạn nhập. Hãy dùng đúng số PI hiển thị trên nhiệm vụ trước khi nhận.'],
      ['Vì sao giá PI ảnh hưởng thu nhập DataLab?', 'AInvest (12/12/2026) nêu rằng tiền công tính bằng PI nên người làm chịu rủi ro giá từ lúc nhận đến lúc bán. Ở mức 0,054 USD/PI, một nhiệm vụ 100 PI khoảng 5,40 USD; giảm 20% trước khi bán còn khoảng 4,32 USD. Bảng rủi ro giá phía trên giúp bạn thử các kịch bản.'],
      ['Giá PI lấy từ đâu?', 'Từ bạn. Trang này không tải, không lưu và không hiển thị giá thị trường PI nào; bạn tự nhập giá PI theo USD muốn dùng để tính. Tỷ giá tiền tệ lấy từ open.er-api.com. Không đảm bảo giao dịch được đúng mức giá nào.'],
      ['Công cụ này có liên kết với Pi Network không?', 'Không. Đây là công cụ tính toán độc lập.']
    ],
    sources: null
  }
};
// 15/12/2026: trang /vi/ và kênh Pi không được có link sàn nào -> bỏ hẳn mục nguồn sàn khỏi /vi/ (kể cả chữ).
L.vi.sources = L.en.sources.map((s, i) => [['CryptoBriefing - Pi Network ra mắt DataLab beta (12/12/2026)', 'AInvest - Pi Network trả công người làm dữ liệu bằng Pi (12/12/2026)', null, 'Tỷ giá từ open.er-api.com'][i], s[1]]).filter((s) => s[0]);

const CUR = core.CURRENCIES;
const slug = (lang, code) => (lang === 'en' ? 'pi-to-' : 'pi-sang-') + code.toLowerCase();
const GUIDES = {
  dl: { en: 'pi-datalab-earnings-guide', vi: 'huong-dan-thu-nhap-pi-datalab' },
  pnl: { en: 'pi-profit-loss-calculator', vi: 'tinh-lai-lo-pi' }
};
const pathOf = (lang, kind, code) => {
  const pre = lang === 'vi' ? '/vi' : '';
  if (kind === 'guide') return pre + '/' + GUIDES[code][lang] + '/';
  return kind === 'home' ? (pre || '') + '/' : pre + '/' + slug(lang, code) + '/';
};
const abs = (p) => cfg.siteUrl + p;
const rel = (p) => basePath + p; // root-relative links incl. subpath prefix (GitHub Pages project site)
const AMOUNTS = [1, 5, 10, 50, 100, 500, 1000, 10000];

const fill = (tpl, vars) => tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => {
  if (!(k in vars)) throw new Error('missing placeholder value: ' + k);
  return vars[k];
});
const sub = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
const jsonLd = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

// ---- Own digital products (Gumroad) + bio hub. Hub link is EN-only (the hub lists an exchange card); /vi/ gets clean product links only. ----
const GUM_RE = /^https:\/\/aivaynhi\.gumroad\.com\/l\/[a-z0-9]+$/;
// lipi-hub lists an OKX exchange referral link and the OKX Funding Radar -> hub link disabled on every language (compliance).
const HUB_LINK_ENABLED = false;
const PRODUCTS = (cfg.products || []).filter((p) => p && GUM_RE.test(p.url));
const HUB = /^https:\/\/[^\s"'<>]+\/$/.test(cfg.hubUrl || '') ? cfg.hubUrl : '';
const PT = {
  en: { h: 'AI kits from the maker of this toolkit', note: 'Pi DataLab is AI data work. These are our own digital products on Gumroad - instant download, no subscription.', go: 'Get it on Gumroad →', hub: 'All free tools and products in one place:',
    inline: 'Organise your DataLab tasks and earnings:' },
  vi: { h: 'Bộ công cụ AI từ tác giả bộ máy tính này', note: 'Pi DataLab là công việc dữ liệu AI. Đây là sản phẩm số của chính chúng tôi trên Gumroad (nội dung tiếng Anh) - tải ngay, không thuê bao.', go: 'Xem trên Gumroad →', hub: '',
    inline: 'Quản lý nhiệm vụ và thu nhập DataLab:' }
};
const utm = (u, lang, c) => u + '?utm_source=pi_toolkit&utm_medium=cta&utm_campaign=' + lang + '_' + c;
function productsBlock(lang, key) {
  if (!PRODUCTS.length) return '';
  const T = PT[lang];
  return '<section class="card" id="gumroad-cta"><h2>' + esc(T.h) + '</h2><p class="note small">' + esc(T.note) + '</p><div class="pgrid">' +
    PRODUCTS.map((p) => '<a class="prod" href="' + esc(utm(p.url, lang, 'footer_' + key)) + '" rel="noopener" target="_blank" data-product="' + esc(p.id) + '"><b>' + esc(p.name) + '</b><span class="price">' + esc(p.price) + '</span><span>' + esc(lang === 'vi' ? (p.pitchVi || p.pitch) : p.pitch) + '</span><span class="go">' + esc(T.go) + '</span></a>').join('') +
    '</div>' + (HUB_LINK_ENABLED && lang !== 'vi' && HUB ? '<p class="note small">' + esc(T.hub) + ' <a id="hub-link" href="' + esc(HUB) + '" rel="noopener" target="_blank">lipi hub</a></p>' : '') + '</section>';
}
function inlineCta(lang, key) {
  const p = PRODUCTS.find((x) => x.id === 'yogmhq'); if (!p) return '';
  return '<p class="upsell" id="cta-inline">' + esc(PT[lang].inline) + ' <a href="' + esc(utm(p.url, lang, 'inline_' + key)) + '" rel="noopener" target="_blank" data-product="' + esc(p.id) + '">' + esc(p.name) + '</a> (' + esc(p.price) + ')</p>';
}
const NAVG = { en: { dl: 'DataLab guide', pnl: 'P/L calculator' }, vi: { dl: 'Hướng dẫn DataLab', pnl: 'Tính lãi/lỗ' } };
// Guide pages: facts only from the cited sources; example maths from the calculator defaults and an illustrative PI price of 0.05 USD (a placeholder, not a market price).
const usd = (x, loc) => core.fmtMoney(x, 'USD', loc);
const EX_PRICE = 0.05; // illustrative placeholder price typed by a user, not market data
const exPi = 10 * 6 * 2 * 20, exNow = exPi * EX_PRICE, exAfter = exNow * 0.8;
const hold = 1000, cost = 0.1, holdVal = hold * EX_PRICE, holdPnl = holdVal - hold * cost;
const G = {
  dl: {
    en: { title: 'Pi DataLab Earnings Guide - estimate PI income & price risk', h1: 'Pi DataLab earnings guide',
      desc: 'How to estimate what Pi DataLab tasks really pay: PI per task x tasks per hour x hours, converted at the PI price you enter, plus the price risk between earning and selling.',
      intro: 'A step-by-step guide to estimating Pi DataLab income with your own numbers - the calculator on this page does the maths.',
      body: '<h2>What Pi DataLab is</h2><p>According to CryptoBriefing (12 Dec 2026), Pi Network released a beta of Pi DataLab, connecting businesses and AI developers with people who supply human input such as labeling and evaluating AI output. Verified Pioneers can earn PI or other Pi ecosystem tokens. No tasks were available when the beta went live, so there is no public reward rate yet.</p>' +
        '<h2>The formula</h2><p>PI per month = reward per task x tasks per hour x hours per day x days per month x (1 - fees). Value = PI x PI price on the day you sell.</p>' +
        '<h2>Worked example (placeholder inputs, not real DataLab rates)</h2><p>10 PI x 6 tasks/hour x 2 hours x 20 days = ' + core.fmtNum(exPi, 'en-US', 0) + ' PI per month. At an illustrative PI price of ' + EX_PRICE + ' USD (a placeholder, not a market price) that is ' + usd(exNow, 'en-US') + '; if PI falls 20% before you sell it is ' + usd(exAfter, 'en-US') + '.</p>' +
        '<h2>Checklist before you accept a task</h2><ol><li>Write down the PI reward shown on the task.</li><li>Time one task to get a realistic tasks-per-hour figure.</li><li>Enter both in the estimator above and check USD per hour at the PI price you entered.</li><li>Use the price-risk table to see what a 10-50% PI move does to the same work.</li><li>Download the table as CSV to track your real results.</li></ol>' },
    vi: { title: 'Hướng dẫn tính thu nhập Pi DataLab & rủi ro giá PI', h1: 'Hướng dẫn tính thu nhập Pi DataLab',
      desc: 'Cách ước tính thu nhập thật từ nhiệm vụ Pi DataLab: PI mỗi nhiệm vụ x số nhiệm vụ mỗi giờ x số giờ, quy đổi theo giá PI bạn tự nhập, kèm rủi ro giá từ lúc nhận đến lúc bán.',
      intro: 'Hướng dẫn từng bước ước tính thu nhập Pi DataLab bằng số liệu của chính bạn - máy tính trên trang này tự làm phép tính.',
      body: '<h2>Pi DataLab là gì</h2><p>Theo CryptoBriefing (12/12/2026), Pi Network đã ra mắt bản beta Pi DataLab, kết nối doanh nghiệp và nhà phát triển AI với người cung cấp đầu vào của con người như gắn nhãn và đánh giá kết quả AI. Pioneer đã xác minh có thể nhận PI hoặc token khác trong hệ sinh thái Pi. Khi beta mở chưa có nhiệm vụ nào, nên hiện chưa có mức thưởng công khai.</p>' +
        '<h2>Công thức</h2><p>PI mỗi tháng = thưởng mỗi nhiệm vụ x số nhiệm vụ mỗi giờ x số giờ mỗi ngày x số ngày mỗi tháng x (1 - phí). Giá trị = số PI x giá PI vào ngày bạn bán.</p>' +
        '<h2>Ví dụ minh họa (số giả định, không phải mức thưởng thật)</h2><p>10 PI x 6 nhiệm vụ/giờ x 2 giờ x 20 ngày = ' + core.fmtNum(exPi, 'vi-VN', 0) + ' PI mỗi tháng. Với giá PI minh họa ' + core.fmtNum(EX_PRICE, 'vi-VN', 2) + ' USD (số giả định, không phải giá thị trường) tương đương ' + usd(exNow, 'vi-VN') + '; nếu PI giảm 20% trước khi bán còn ' + usd(exAfter, 'vi-VN') + '.</p>' +
        '<h2>Kiểm tra trước khi nhận nhiệm vụ</h2><ol><li>Ghi lại số PI thưởng hiển thị trên nhiệm vụ.</li><li>Bấm giờ một nhiệm vụ để có tốc độ thực tế.</li><li>Nhập vào máy tính phía trên và xem USD mỗi giờ theo giá PI bạn nhập.</li><li>Dùng bảng rủi ro giá để xem PI biến động 10-50% ảnh hưởng thế nào.</li><li>Tải bảng CSV để theo dõi kết quả thật.</li></ol>' }
  },
  pnl: {
    en: { title: 'Pi Profit/Loss Calculator - PI holdings value & break-even', h1: 'Pi profit / loss & break-even calculator',
      desc: 'Calculate the value of the PI you hold, your profit or loss against your average buy price, and the break-even and target prices - with the PI price you enter and 10 currencies.',
      intro: 'Enter how much PI you hold and your average buy price to see current value and profit or loss. The formulas below show the break-even maths.',
      body: '<h2>The formulas</h2><ul><li>Current value = PI held x current PI price.</li><li>Cost basis = PI held x average buy price.</li><li>Profit / loss = current value - cost basis; % = (current price - average price) / average price x 100.</li><li>Break-even price = average buy price (add your fees per PI if you paid any).</li><li>Price needed for a target profit = average price + target profit / PI held.</li></ul>' +
        '<h2>Worked example (calculator defaults)</h2><p>' + core.fmtNum(hold, 'en-US', 0) + ' PI bought at ' + cost + ' USD = ' + usd(hold * cost, 'en-US') + ' cost basis. At an illustrative PI price of ' + EX_PRICE + ' USD (a placeholder, not a market price) the holding is worth ' + usd(holdVal, 'en-US') + ', a result of ' + usd(holdPnl, 'en-US') + '. Break-even needs PI back at ' + cost + ' USD.</p>' +
        '<h2>Tips</h2><ul><li>Use the converter to see the same value in your local currency.</li><li>The PI price is the one you type in; nothing guarantees you can sell at exactly that price.</li></ul>' },
    vi: { title: 'Tính lãi/lỗ Pi - giá trị PI đang giữ & giá hòa vốn', h1: 'Máy tính lãi / lỗ & giá hòa vốn Pi',
      desc: 'Tính giá trị số PI bạn đang giữ, lãi hoặc lỗ so với giá mua trung bình, giá hòa vốn và giá mục tiêu - theo giá PI bạn tự nhập và 10 loại tiền tệ.',
      intro: 'Nhập số PI đang giữ và giá mua trung bình để xem giá trị hiện tại và lãi/lỗ. Công thức bên dưới giải thích cách tính giá hòa vốn.',
      body: '<h2>Công thức</h2><ul><li>Giá trị hiện tại = số PI x giá PI hiện tại.</li><li>Vốn gốc = số PI x giá mua trung bình.</li><li>Lãi / lỗ = giá trị hiện tại - vốn gốc; % = (giá hiện tại - giá trung bình) / giá trung bình x 100.</li><li>Giá hòa vốn = giá mua trung bình (cộng thêm phí trên mỗi PI nếu có).</li><li>Giá cần đạt cho mức lãi mục tiêu = giá trung bình + lãi mục tiêu / số PI.</li></ul>' +
        '<h2>Ví dụ (giá trị mặc định của máy tính)</h2><p>' + core.fmtNum(hold, 'vi-VN', 0) + ' PI mua giá ' + core.fmtNum(cost, 'vi-VN', 2) + ' USD = vốn gốc ' + usd(hold * cost, 'vi-VN') + '. Với giá PI minh họa ' + core.fmtNum(EX_PRICE, 'vi-VN', 2) + ' USD (số giả định, không phải giá thị trường) khoản này trị giá ' + usd(holdVal, 'vi-VN') + ', kết quả ' + usd(holdPnl, 'vi-VN') + '. Muốn hòa vốn cần giá PI quay lại ' + core.fmtNum(cost, 'vi-VN', 2) + ' USD.</p>' +
        '<h2>Lưu ý</h2><ul><li>Dùng phần quy đổi để xem cùng giá trị theo tiền tệ địa phương.</li><li>Giá PI là giá bạn tự nhập; không đảm bảo bán được đúng mức giá đó.</li></ul>' }
  }
};
// Hard compliance switch: no OKX/exchange affiliate CTA or /go/okx redirect on any page, even if OKX_REF_URL is configured. The cross-link to the funding radar was removed on 2026-12-14 (OKX API Agreement 9.3(b)/9.4 review): no traffic is sent to the radar.
const EXCHANGE_PROMO_ENABLED = false;
// ---- LinkGuard safety block (Pi fake-link / phishing checker) - shown on every page, both languages ----
const LINKGUARD_URL = 'https://linkguard0877.pinet.com';
const LG = {
  en: { h: 'Suspicious Pi link or phishing site?', text: 'Verify it on LinkGuard before you open it, connect your wallet or sign in.', btn: 'Check the link on LinkGuard \u2192',
    warn: 'Safety: never enter your 24-word passphrase on any website, form or chat. LinkGuard is an independent Pi app; this toolkit is not affiliated with it.' },
  vi: { h: 'Nghi ngờ link Pi giả mạo / phishing?', text: 'Kiểm tra ngay bằng LinkGuard trước khi mở link, kết nối ví hoặc đăng nhập.', btn: 'Kiểm tra link bằng LinkGuard \u2192',
    warn: 'An toàn: không bao giờ nhập 24 từ passphrase vào bất kỳ trang web, biểu mẫu hay đoạn chat nào. LinkGuard là ứng dụng Pi độc lập; bộ công cụ này không liên kết với LinkGuard.' }
};
function linkGuardBlock(lang) {
  const T = LG[lang];
  return '<aside class="card safety" id="linkguard" aria-labelledby="linkguard-h"><h2 id="linkguard-h">\u{1F6E1}\uFE0F ' + esc(T.h) + '</h2><p>' + esc(T.text) + '</p>' +
    '<a class="btn" id="linkguard-link" href="' + LINKGUARD_URL + '" rel="noopener noreferrer" target="_blank">' + esc(T.btn) + '</a>' +
    '<p class="note small warnline">' + esc(T.warn) + '</p></aside>';
}
const tpl = rd('src/page.html');
const pages = [];

function build(lang, kind, cur) {
  const T = L[lang], alt = lang === 'en' ? 'vi' : 'en';
  const c = cur && kind === 'conv' ? core.currency(cur) : null;
  const names = c ? { C: c.code, N: c[lang] } : {};
  const GD = kind === 'guide' ? G[cur][lang] : null;
  const title = GD ? GD.title : kind === 'home' ? T.homeTitle : sub(T.convTitle, names);
  const desc = GD ? GD.desc : kind === 'home' ? T.homeDesc : sub(T.convDesc, names);
  const h1 = GD ? GD.h1 : kind === 'home' ? T.homeH1 : sub(T.convH1, names);
  const intro = GD ? GD.intro : kind === 'home' ? T.homeIntro : sub(T.convIntro, names);
  const ckey = GD ? GUIDES[cur].en : kind === 'home' ? 'home' : 'pi-to-' + String(cur).toLowerCase();
  const myPath = pathOf(lang, kind, cur), altPath = pathOf(alt, kind, cur);
  const hreflang = [
    '<link rel="alternate" hreflang="' + lang + '" href="' + abs(myPath) + '">',
    '<link rel="alternate" hreflang="' + alt + '" href="' + abs(altPath) + '">',
    '<link rel="alternate" hreflang="x-default" href="' + abs(pathOf('en', kind, cur)) + '">'
  ].join('\n');
  const currencyOptions = CUR.map((x) => '<option value="' + x.code + '"' + (x.code === ((kind === 'conv' && cur) || (lang === 'vi' ? 'VND' : 'USD')) ? ' selected' : '') + '>' + x.code + ' - ' + esc(x[lang]) + '</option>').join('');
  const nav = '<a href="' + rel(pathOf(lang, 'home')) + '">' + esc(T.navHome) + '</a>' +
    '<a href="' + rel(pathOf(lang, 'conv', lang === 'vi' ? 'VND' : 'USD')) + '">' + esc(T.navConv) + '</a>' +
    Object.keys(GUIDES).map((g) => '<a href="' + rel(pathOf(lang, 'guide', g)) + '">' + esc(NAVG[lang][g]) + '</a>').join('');

  // SEO block
  let seo;
  const otherLinks = CUR.filter((x) => kind !== 'conv' || x.code !== cur).map((x) => '<a href="' + rel(pathOf(lang, 'conv', x.code)) + '">PI → ' + x.code + '</a>').join(' · ');
  if (kind === 'conv') {
    seo = '<section class="card" id="table"><h2>PI → ' + cur + '</h2><p class="note small">' + esc(T.seoLead) + '</p>' +
      '<p>' + esc(T.price_note) + '</p>' +
      '<h3>' + esc(T.other) + '</h3><p>' + otherLinks + '</p></section>';
  } else if (kind === 'guide') {
    seo = '<section class="card guide" id="guide">' + GD.body + '<h3>' + esc(T.home_links) + '</h3><p>' + otherLinks + '</p></section>';
  } else {
    seo = '<section class="card" id="links"><h2>' + esc(T.home_links) + '</h2><p>' +
      CUR.map((x) => '<a href="' + rel(pathOf(lang, 'conv', x.code)) + '">PI → ' + x.code + '</a>').join(' · ') + '</p></section>';
  }

  // CTA blocks (hidden until Li supplies links)
  let cta = '';
  // VN compliance lock: never render crypto exchange affiliate/promo CTAs on /vi/ pages
  // Compliance (all languages): exchange affiliate/promo CTAs are disabled site-wide; VN lock `lang !== 'vi'` kept as a second guard.
  if (EXCHANGE_PROMO_ENABLED && cfg.okxRefUrl && lang !== 'vi') {
    cta += '<section class="card" id="cta"><h2>' + esc(T.cta_h) + '</h2><p><span class="ad">' + esc(T.ad) + '</span>' + esc(T.cta_text) + '</p>' +
      '<a class="btn" href="' + rel('/go/okx') + '" rel="sponsored nofollow noopener" target="_blank">' + esc(T.cta_btn) + '</a></section>';
  }

  const faq = T.faq.map((q) => '<details><summary>' + esc(q[0]) + '</summary><p>' + esc(q[1]) + '</p></details>').join('');
  const sources = T.sources.map((s) => '<li><a href="' + esc(s[1]) + '" rel="noopener nofollow" target="_blank">' + esc(s[0]) + '</a></li>').join('');
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: h1, url: abs(myPath), inLanguage: lang, applicationCategory: 'FinanceApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: T.faq.map((q) => ({ '@type': 'Question', name: q[0], acceptedAnswer: { '@type': 'Answer', text: q[1] } })) }
  ];
  const analytics = cfg.cfBeaconToken
    ? '<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon=\'{"token": "' + cfg.cfBeaconToken + '"}\'><\/script>' : '';
  const html = fill(tpl, Object.assign({}, T, {
    lang, title: esc(title), description: esc(desc), canonical: abs(myPath), hreflang,
    assetBase: basePath + '/', jsonld: jsonLd(ld), homeHref: rel(pathOf(lang, 'home')), brand: esc(T.brand),
    nav, altHref: rel(altPath), altLang: alt, altLabel: esc(T.altLabel),
    h1: esc(h1), intro: esc(intro), currencyOptions, ctaBlock: cta, linkGuardBlock: linkGuardBlock(lang), seoBlock: seo, productsBlock: productsBlock(lang, ckey), inlineCta: inlineCta(lang, ckey), faq, sources,
    pageConfig: jsonLd({ lang, locale: T.locale, focus: kind, msg: Object.assign({}, T.status) }),
    fxJson: jsonLd(fxData), analytics,
    // text fields are static trusted strings; escape those used inside HTML text
    disclaimer: esc(T.disclaimer), privacy: esc(T.privacy),
    // Community pricing note (Li, 14/12/2026): EN pages get the English line, VI pages the Vietnamese line.
    pioneerNote: lang === 'vi' ? 'Pioneer có ưu đãi riêng, nhắn <a href="https://x.com/lipiDaiViet" rel="noopener">@lipiDaiViet</a> để trao đổi chi tiết' : 'Pioneers: DM <a href="https://x.com/lipiDaiViet" rel="noopener">@lipiDaiViet</a> for community pricing'
  }, escAll(T)));
  pages.push({ lang, kind, cur, path: myPath, html });
}
function escAll(T) {
  const o = {};
  ['h_price', 'lbl_price', 'price_note', 'h_conv', 'lbl_amount', 'lbl_currency', 'lbl_value', 'lbl_rate', 'h_dl', 'dl_note', 'dl_example', 'lbl_reward', 'lbl_tph', 'lbl_hpd', 'lbl_dpm', 'lbl_change', 'lbl_fee',
    'out_tasks', 'out_pi', 'out_usd_now', 'out_usd_after', 'out_hour', 'out_local', 'h_scen', 'th_shock', 'th_price', 'th_value', 'th_delta', 'btn_csv', 'h_pnl', 'lbl_hold', 'lbl_cost',
    'out_value', 'out_costtotal', 'out_pnl', 'h_faq', 'h_sources'].forEach((k) => { o[k] = esc(T[k]); });
  return o;
}

['en', 'vi'].forEach((lang) => { build(lang, 'home'); CUR.forEach((c) => build(lang, 'conv', c.code)); Object.keys(GUIDES).forEach((g) => build(lang, 'guide', g)); });

// write
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
['core.js', 'app.js', 'styles.css'].forEach((f) => fs.copyFileSync(path.join(ROOT, 'src', f), path.join(DIST, 'assets', f)));
pages.forEach((p) => {
  const dir = path.join(DIST, p.path);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), p.html);
});
fs.writeFileSync(path.join(DIST, 'robots.txt'), 'User-agent: *\nAllow: /\nDisallow: ' + basePath + '/go/\nSitemap: ' + cfg.siteUrl + '/sitemap.xml\n');
fs.writeFileSync(path.join(DIST, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  pages.map((p) => '<url><loc>' + abs(p.path) + '</loc><lastmod>' + buildDate + '</lastmod></url>').join('\n') + '\n</urlset>\n');
fs.writeFileSync(path.join(DIST, '404.html'), '<!doctype html><meta charset="utf-8"><title>404</title><p>Not found. <a href="' + (basePath || '') + '/">Pi Pioneer Toolkit</a></p>\n');
fs.writeFileSync(path.join(DIST, '.nojekyll'), '');
fs.writeFileSync(path.join(DIST, '_headers'),
  '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n' +
  "  Content-Security-Policy: default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; connect-src 'self' https://open.er-api.com https://cloudflareinsights.com; style-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\n" +
  '/assets/*\n  Cache-Control: public, max-age=3600\n');
if (EXCHANGE_PROMO_ENABLED && cfg.okxRefUrl) fs.writeFileSync(path.join(DIST, '_redirects'), '/go/okx ' + cfg.okxRefUrl + ' 302\n');
console.log('built', pages.length, 'pages ->', DIST, '| okxCTA:', !!cfg.okxRefUrl);
