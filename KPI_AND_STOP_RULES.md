# KPI & ngưỡng dừng — Pi Pioneer Toolkit

*Mốc tính từ ngày Li bấm deploy công khai (gọi là D0). Nếu D0 = 14/12/2026 thì D14 = 28/12/2026, D30 = 13/01/2027. Đây là MỤC TIÊU để đo, không phải dự báo. Hiện CHƯA có số liệu traffic nào (chưa deploy).*

## Đo bằng gì (đều miễn phí)
- Lượt xem/khách: Cloudflare Web Analytics (token điền vào `cfBeaconToken`) hoặc Pages Analytics.
- Lập chỉ mục & truy vấn: Google Search Console (Li xác minh tên miền/URL prefix — bước người thật).
- Click/đăng ký/hoa hồng OKX: bảng điều khiển link giới thiệu OKX của Li (Li cần xác nhận bảng này có số click/đăng ký; nếu không, dùng số liệu Cloudflare cho /go/okx làm xấp xỉ thấp hơn thực tế).

## KPI ngày 14 (D14)
| Chỉ số | Mục tiêu | Ngưỡng dừng/hành động |
|---|---|---|
| Đã deploy + sitemap nộp Search Console | Có, trước D3 | Chưa deploy sau D7 do chờ Li ⇒ nhắc 1 lần duy nhất, rồi ngừng mọi việc phân phối |
| Trang được Google lập chỉ mục | ≥ 12/22 | < 3/22 ⇒ kiểm tra lỗi kỹ thuật (robots, canonical, tên miền pages.dev bị đánh giá thấp) và cân nhắc tên miền riêng (CHI TIỀN ⇒ cần Li duyệt) |
| Lượt xem tích lũy | ≥ 300 | < 100 ⇒ đóng băng phát triển, chỉ giữ chạy (chi phí 0) |
| Nguồn truy cập ngoài X (tìm kiếm, cộng đồng Pi) | ≥ 40% | < 10% ⇒ kênh duy nhất là X (reach ~0) ⇒ coi như chưa có phân phối |
| Click CTA OKX | ≥ 15 | 0 click với ≥ 300 lượt xem ⇒ đổi vị trí/nội dung CTA 1 lần |

## KPI ngày 30 (D30)
| Chỉ số | Mục tiêu | Ngưỡng dừng/hành động |
|---|---|---|
| Lượt xem tích lũy | ≥ 1.000 | < 300 ⇒ **DỪNG** mở rộng; lưu trữ dự án (giữ site tĩnh 0 USD) và chuyển công sức sang sản phẩm số khác |
| Từ khóa có hiển thị trong Search Console | ≥ 10 từ khóa, ≥ 1 từ khóa vị trí ≤ 20 | 0 hiển thị ⇒ đổi ngách nội dung (vd. trang tin DataLab/KYC) hoặc dừng |
| Click CTA OKX | ≥ 50 | < 10 ⇒ bỏ CTA, thử gói Pro |
| Doanh thu thật (USDT/USDC về OKX hoặc 1 đơn gói Pro) | ≥ 1 giao dịch đầu tiên | = 0 và lượt xem < 300 ⇒ dừng; = 0 nhưng lượt xem ≥ 1.000 ⇒ bật thử gói Pro ($5–9) |

**Quy tắc ghi doanh thu:** chỉ tính khi tiền đã về ví/tài khoản. Ước tính trung thực: ở 1.000 lượt xem/tháng, doanh thu hoa hồng OKX kỳ vọng chỉ cỡ vài USD (xem tự phản biện) — dự án này là *tài sản lưu lượng*, không phải nguồn tiền nhanh.

## Điều kiện dừng khẩn (bất kỳ lúc nào)
- OKX/CoinGecko đổi API khiến giá live lỗi >48h và snapshot lỗi thời ⇒ ẩn bảng số, giữ trang giải thích, hoặc gỡ.
- OKX/Pi Network yêu cầu gỡ nhãn hiệu/quảng bá ⇒ gỡ ngay.
- Phát hiện số liệu sai (test lệch) ⇒ gỡ trang bị ảnh hưởng tới khi sửa.
