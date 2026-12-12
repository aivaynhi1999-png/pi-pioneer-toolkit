# Việc cần Li duyệt/bấm để ra mắt (mọi thứ khác đã tự động)

Chưa có gì được công bố. Dist chỉ nằm trên máy chủ.

1. **Chọn nơi host & tạo tài khoản** (Cloudflare Pages hoặc GitHub Pages — miễn phí). Li đăng nhập/xác minh; bot không thể làm thay.
2. **Duyệt công khai**: Li bấm xác nhận "đưa lên mạng". Trước đó bot build lại bằng `SITE_URL=https://<tên-dự-án>.pages.dev npm run build`.
3. **Link giới thiệu OKX**: Li xác nhận dùng link nào (hiện cấu hình để trống ⇒ CTA ẩn) và đọc lại điều khoản affiliate/vùng bị hạn chế của OKX. Điền vào `okxRefUrl` rồi build lại.
4. **Cloudflare Web Analytics token** (miễn phí) → `cfBeaconToken` để đo KPI.
5. **Google Search Console**: Li xác minh site và nộp `sitemap.xml`.
6. **Nhãn hiệu**: xác nhận chấp nhận dòng "không liên kết với Pi Network" (đã có ở chân trang).
7. **Bài giới thiệu trên X**: bot soạn nháp, Li duyệt và đăng (bot không tự đăng).
8. **Chỉ khi bán gói Pro sau này**: Li tự mở cổng thanh toán (Gumroad/khác), tự nhập tài khoản nhận tiền (USDT/USDC về OKX; fiat về ngân hàng đang dùng). Xác minh riêng việc cổng đó trả về Việt Nam được không; một bài so sánh bên thứ ba bot đọc có ghi "Lemon Squeezy is closing" — chưa kiểm chứng nên đừng chọn Lemon Squeezy trước khi Li xác minh.
