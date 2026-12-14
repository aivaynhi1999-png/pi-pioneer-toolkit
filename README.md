# Pi Pioneer Toolkit (MVP #1 của Xưởng Sản Phẩm Số)

Công cụ web **tĩnh, miễn phí, 0 USD hạ tầng**, song ngữ **EN + VI**, cho cộng đồng Pi Network:
1. **Máy tính thu nhập Pi DataLab + bảng rủi ro giá PI** — người dùng tự nhập mức thưởng/nhiệm vụ, tốc độ, giờ; công cụ KHÔNG giả định mức thưởng nào. Tính PI/tháng, USD/tháng, và hệ quả khi giá PI đổi (−50%…+50%) trước lúc bán. Xuất CSV.
2. **Quy đổi PI → 10 tiền tệ** (USD, VND, PHP, IDR, INR, NGN, KRW, EUR, THB, BRL). Giá PI do **người dùng tự nhập** (USD mỗi PI); tỷ giá tiền tệ lấy từ open.er-api.com.
3. **Tính lãi/lỗ** khoản PI đang giữ.
4. **22 trang tĩnh** (2 trang chủ + 10 trang quy đổi × 2 ngôn ngữ) có title/description/canonical/hreflang/JSON-LD/sitemap/robots — để kéo traffic tìm kiếm tự nhiên (X của Li hiện gần như không có reach, xem docs/ANALYSIS_3_OPTIONS.md).

Không backend, không cookie, không tài khoản, không lưu dữ liệu, không thư viện ngoài.

## Khác biệt so với `/workspace/global-revenue/mvp/` (OKX Funding & Crowding Radar)
Không trùng, mà bổ trợ: Radar = chủ đề phái sinh crypto tiếng Anh (cạnh tranh trực diện Coinglass...); Toolkit = ngách **Pi / DataLab, tiếng Việt + 9 thị trường khác**, đúng chủ đề kênh @lipiDaiViet. Từ 14/12/2026 Toolkit KHÔNG còn cross-link tới Radar (đã bỏ `radarUrl`), vì Radar đã thu gọn để phù hợp OKX API Agreement 9.3(b)/9.4. Hai sản phẩm KHÔNG chia sẻ mã nguồn.

## Lệnh
```bash
cd /workspace/digital-products/pi-pioneer-toolkit

npm run build        # -> dist/ (22 trang + assets + sitemap + _headers)
npm test             # 17 core + 9 build + 11 DOM (Chrome headless thật) — offline, xác định
npm run test:live    # cần mạng: kiểm tra trang LIVE đã deploy (không còn ô giá, 0 request tới okx.com)

```
Cấu hình: `config/site.config.json` (siteUrl, okxRefUrl, cfBeaconToken) hoặc biến môi trường SITE_URL / OKX_REF_URL. **Mặc định okxRefUrl rỗng ⇒ nút CTA ẩn, không có quảng cáo nào.**

## Deploy 0 USD (bước do Li bấm — xem LAUNCH_CHECKLIST.md)
Cloudflare Pages → Upload assets → kéo thư mục `dist/` (đã build với SITE_URL thật) → nhận `<project>.pages.dev`. Hoặc GitHub Pages. Tệp `_headers` (CSP chặt, nosniff, X-Frame-Options) và `_redirects` (/go/okx) chạy trên Cloudflare Pages.

## Nhận tiền (Li đã chốt 13/12/2026 03:40)
- USDT/USDC → nhận về sàn OKX (hoa hồng giới thiệu OKX trả trong tài khoản OKX).
- Tiền pháp định (nếu sau này bán gói Pro): cổng hỗ trợ chuyển khoản về ngân hàng Li đang dùng; Li tự nhập thông tin khi kích hoạt. Repo này **không chứa** và không bao giờ được chứa số thẻ/tài khoản/khóa API.

## Cấu trúc
`src/core.js` (logic thuần, test được) · `src/app.js` (DOM) · `src/page.html` + `src/styles.css` · `scripts/build.js` · `data/fx.json` (chỉ tỷ giá tiền tệ) · `tests/*` · `docs/ANALYSIS_3_OPTIONS.md` · `KPI_AND_STOP_RULES.md`

## Thay đổi 14/12/2026 — gỡ ô giá PI/USDT (Quyết định của Quản gia)
Ô giá PI/USDT (lấy từ API OKX, dự phòng CoinGecko) đã được gỡ khỏi cả 26 trang vì OKX API Agreement mục 9.3(b) và 9.4 (cách đọc văn bản, không phải ý kiến pháp lý). Không thay bằng nguồn giá khác.
- Gỡ: ô giá + dòng trạng thái giá, mọi lệnh fetch OKX/CoinGecko ở client, `data/snapshot.json`, `scripts/fetch_snapshot.js`, `scripts/refresh.sh`, cron hằng ngày trong workflow, bảng quy đổi tham khảo tính từ giá snapshot, chữ "giá live" trong title/description/FAQ/nguồn.
- Giữ: khối LinkGuard, máy tính DataLab, quy đổi, lãi/lỗ — tất cả tính từ **giá PI người dùng tự nhập** (ô "Giá PI của bạn"); tỷ giá tiền tệ vẫn từ open.er-api.com (không phải dữ liệu OKX).
- File đã gỡ được lưu tại `/workspace/digital-products/_archive/pi-pioneer-toolkit-okx-price-removed-2026-12-14/`.
