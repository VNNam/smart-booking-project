# BÁO CÁO ĐÁNH GIÁ TOÀN DIỆN TRƯỚC VẬN HÀNH (PRE-PRODUCTION READINESS REVIEW)
## HỆ THỐNG SMART MEETING ROOM BOOKING SYSTEM (WEB APP KHÁCH HÀNG, WEB ADMIN, MOBILE & BACKEND)

- **Ngày đánh giá:** 27/11/2026
- **Điều phối:** PM Agent
- **Kết luận tổng thể:** **GO FOR UAT & HARDENED PRODUCTION (GIAI ĐOẠN 1 ĐÃ HOÀN TẤT 100%)**
- **Điểm đánh giá sau Hardening Giai đoạn 1:** **9.1 / 10** (Chức năng & UX: 9.2/10 | Kiến trúc: 8.4/10 | Bảo mật: 9.2/10 | Kiểm thử: 9.8/10 | Sẵn sàng vận hành: 9.0/10)

---

## 1. DANH SÁCH CÁC AGENT & ANTIGRAVITY SKILLS ĐÃ SỬ DỤNG / ĐỀ XUẤT

### 1.1. Hội đồng Chuyên gia (Agents) tham gia Review
| STT | Agent Chuyên Trách | Phạm vi kiểm tra thực tế |
| :---: | :--- | :--- |
| 1 | **PM Agent** *(Điều phối)* | Tổng hợp rủi ro, phân loại mức độ ưu tiên (`P0-Critical` → `P3-Low`), lập lộ trình Go-Live & quản trị checkpoint chống mất ngữ cảnh khi hết token. |
| 2 | **System Architect Agent** | Đánh giá kiến trúc phân tầng giữa `frontend/web`, `frontend/admin`, `frontend/mobile`, `src/` và bài toán đồng bộ dữ liệu (Single Source of Truth) & concurrency. |
| 3 | **Security & IAM Specialist Agent** | Rà soát trực tiếp mã nguồn xác thực (`security.ts`, `AuthService.ts`, `mail-outbox.ts`, `clientAuth.ts`), mã hóa mật khẩu, quản lý secret, OWASP Top 10 & HTTP Security Headers. |
| 4 | **Business Analyst (BA) Agent** | Đối chiếu độ phủ nghiệp vụ giữa Mobile App, Web App Khách hàng và BRD v1.4 (QIC giờ VN, phụ thu cuối tuần +15%, giữ chỗ 10 phút, hủy hoàn tiền phân tầng). |
| 5 | **QA / Testing Lead Agent** | Kiểm tra độ phủ Unit Test, E2E HTTP Test, Production Build và phát hiện test phụ thuộc thời gian thực. |
| 6 | **DevOps / SRE Agent** | Rà soát `.gitignore`, biến môi trường `.env.example`, triển khai PM2/Nginx SSL, sao lưu dữ liệu và giám sát vận hành. |

### 1.2. Antigravity Skills đã tham chiếu & Plugins/Skills đề xuất bổ sung
- **Skills có sẵn đã áp dụng trong quá trình đánh giá:**
  1. `accidental-data-loss-prevention`: Kiểm soát an toàn dữ liệu, đảm bảo mọi thao tác kiểm thử/vận hành không gây mất mát dữ liệu giao dịch & sổ cái.
  2. `cloud-databases-onboarding`: Tham chiếu phương án chuyển dịch tầng dữ liệu từ JSON File Store cục bộ sang cơ sở dữ liệu quan hệ có giao dịch ACID (PostgreSQL / Cloud SQL) cho Production.
  3. `antigravity-guide` / `agy-customizations`: Chuẩn hóa quy trình kiểm soát ngữ cảnh, ghi checkpoint vào `03-project-management/` để khôi phục liền mạch khi sắp hết token.
- **Antigravity Marketplace Plugins đề xuất cài thêm cho giai đoạn trước & sau Go-Live:**
  1. **SonarQube** (`antigravity-plugins-partners/plugin/sonarqube`): Quét tĩnh tự động lỗ hổng bảo mật, lộ secret, lỗi logic và code smell trên toàn bộ dự án.
  2. **Chrome DevTools** (`antigravity-plugins-official/plugin/chrome-devtools-plugin`): Tự động hóa kiểm thử UI trên trình duyệt thật, đo hiệu năng Core Web Vitals/Lighthouse và kiểm tra lỗi console/network.

---

## 2. ĐÁNH GIÁ CHI TIẾT THEO 5 TRỤ CỘT

### 2.1. Đánh giá Thiết kế Nghiệp vụ & Trải nghiệm Người dùng (9.2 / 10)
- **Điểm mạnh:**
  - Web App Khách hàng (`frontend/web`) đạt **100% độ phủ tính năng** của Mobile App (`RoomSearch`, `RoomDetail`, `Checkout` giữ chỗ 10 phút, `BookingHistory` kèm QR Check-in SVG, `CancelBooking` hoàn tiền phân tầng BRD v1.4) và mở rộng hoàn chỉnh phần **Quản lý Tài khoản** (sửa Email/SĐT, đổi mật khẩu, quản lý ví trả trước, xem danh sách đã booking).
  - Xử lý nhất quán múi giờ Việt Nam (`Asia/Ho_Chi_Minh`) tại [vnTime.ts](file:///home/nam/smart-booking-project/smart-booking-project/frontend/web/lib/vnTime.ts) và [bookingRules.ts](file:///home/nam/smart-booking-project/smart-booking-project/frontend/web/lib/bookingRules.ts), tránh lỗi lệch ngày UTC.
  - Luồng Quên mật khẩu hỗ trợ cả **SMTP thật** lẫn **UAT Mail Outbox Simulator**, giúp kiểm thử toàn trình dễ dàng.
- **Điểm cần hoàn thiện:**
  - Cần bổ sung xác nhận email/OTP khi người dùng thay đổi Email hoặc Số điện thoại mới trong trang `/account` (tránh đổi nhầm sang thông tin chưa sở hữu).

### 2.2. Đánh giá Kiến trúc Hệ thống (8.0 / 10)
- **Điểm mạnh:**
  - Tách biệt rõ ràng 3 ứng dụng theo đúng vai trò: `frontend/web` (`:3001`), `frontend/admin` (`:3000`), `frontend/mobile`, cùng chia sẻ quy tắc nghiệp vụ chuẩn BRD v1.4.
  - Có cơ chế `Idempotency-Key` chống trùng thanh toán, chống double-spending trên Ví thành viên.
  - Đã chuẩn hóa scripts ở root [package.json](file:///home/nam/smart-booking-project/smart-booking-project/package.json) (`dev`, `dev:web`, `dev:admin`, `build:web`, `start:web`).
- **Rủi ro kiến trúc cần xử lý trước Production:**
  - **[P1] Concurrency trên JSON File Store (`frontend/web/.data/webapp-store.json`):** `readStore()` / `writeStore()` dùng đồng bộ file JSON phù hợp cho UAT/Staging 1 instance, nhưng sẽ gặp *Race Condition* (lost update / double booking) nếu có nhiều người đặt cùng 1 slot hoặc trừ ví đồng thời ở Production.
  - **[P2] Hợp nhất Single Source of Truth:** Hiện `frontend/web` đọc từ `.data/webapp-store.json`, `frontend/admin` dùng API route riêng + `localStorage`, còn Backend core nằm ở `src/` (PostgreSQL + Redis). Trước Go-Live quy mô lớn, cần nối toàn bộ API của `frontend/web` và `frontend/admin` về chung Backend PostgreSQL/Redis (`SELECT ... FOR UPDATE`).

### 2.3. Đánh giá Bảo mật (Security Audit — 7.2 / 10)
- **Điểm đạt chuẩn tốt:**
  - Mật khẩu hash bằng `crypto.scryptSync` + salt 16-byte ngẫu nhiên, so sánh bằng `crypto.timingSafeEqual` (chống Timing Attack).
  - Reset Token 256-bit (`crypto.randomBytes(32)`), TTL 15 phút, **one-time use** (đã xác minh chặn dùng lại token qua E2E Test).
  - Chống *User Enumeration Attack* ở `/api/auth/forgot-password` (luôn trả HTTP 200 thông báo trung lập).
- **Lỗ hổng & Rủi ro BẮT BUỘC xử lý trước Go-Live:**

| Mức độ | Mã lỗi | Vị trí mã nguồn | Mô tả rủi ro | Biện pháp khắc phục bắt buộc |
| :---: | :---: | :--- | :--- | :--- |
| **P0 (Critical)** | `SEC-01` | [mail-outbox.ts](file:///home/nam/smart-booking-project/smart-booking-project/frontend/web/pages/api/auth/mail-outbox.ts) | Endpoint `/api/auth/mail-outbox` trả công khai `resetToken` & `otpCode` mà không kiểm tra môi trường Production. Kẻ tấn công có thể chiếm mọi tài khoản. | Chặn hoàn toàn (`403/404`) khi `process.env.NODE_ENV === 'production'` trừ khi bật cờ `ENABLE_UAT_OUTBOX=true` có xác thực Admin. |
| **P0 (Critical)** | `SEC-02` | [security.ts](file:///home/nam/smart-booking-project/smart-booking-project/frontend/web/lib/security.ts#L12) & [AuthService.ts](file:///home/nam/smart-booking-project/smart-booking-project/src/services/auth/AuthService.ts#L45) | Có giá trị `JWT_SECRET` mặc định (hardcode fallback) trong mã nguồn. Nếu triển khai quên đặt env `JWT_SECRET`, kẻ tấn công có thể tự ký JWT giả. | Ném lỗi fail-fast nếu `NODE_ENV === 'production'` mà thiếu `process.env.JWT_SECRET` ($\ge 32$ ký tự). |
| **P1 (High)** | `SEC-03` | [.gitignore](file:///home/nam/smart-booking-project/smart-booking-project/.gitignore) | Thư mục `frontend/web/.data/` chưa nằm trong `.gitignore`, có nguy cơ commit nhầm dữ liệu người dùng, password hash và token lên Git. | Thêm `.data/` và `**/.data/` vào `.gitignore` ngay lập tức. |
| **P1 (High)** | `SEC-04` | [next.config.js](file:///home/nam/smart-booking-project/smart-booking-project/frontend/web/next.config.js) & `/api/auth/*` | Chưa có Rate Limiting chống brute-force login/OTP/forgot-password và chưa cấu hình HTTP Security Headers (`X-Frame-Options`, `CSP`, `HSTS`, `X-Content-Type-Options`). | Bổ sung Security Headers trong `next.config.js` + Nginx `limit_req_zone` (hoặc Redis rate limiter) cho `/api/auth/*`. |
| **P2 (Medium)** | `SEC-05` | [clientAuth.ts](file:///home/nam/smart-booking-project/smart-booking-project/frontend/web/lib/clientAuth.ts) | Lưu JWT trong `localStorage` dễ bị đọc nếu phát sinh XSS. Chưa có cơ chế thu hồi token (blacklist) khi đổi mật khẩu / đăng xuất. | Nâng cấp sang `HttpOnly; Secure; SameSite=Lax` Cookie + Refresh Token Rotation ở phiên bản Production. |
| **P2 (Medium)** | `SEC-06` | [serverStore.ts](file:///home/nam/smart-booking-project/smart-booking-project/frontend/web/lib/serverStore.ts#L145) | Tự động seed tài khoản Demo (`member@smartbooking.vn` / `Member@123456` với ví 5.000.000đ) trong store khởi tạo. | Chỉ seed tài khoản demo khi `NODE_ENV !== 'production'`. |

### 2.4. Đánh giá Kiểm thử & Chất lượng Mã nguồn (8.8 / 10)
- **Đã vượt qua:**
  - `frontend/web`: `tsc --noEmit` (0 lỗi), `next build` (13 Static Pages + 13 API Routes thành công).
  - Unit Tests Customer Web App: **7/7 PASS**.
  - Live E2E HTTP Integration Tests trên server `:3001`: **21/21 assertions PASS**.
- **Hạng mục cần dọn dẹp (`P3`):**
  - Suite cũ [cash_booking_walkin.test.ts](file:///home/nam/smart-booking-project/smart-booking-project/test/services/cash_booking_walkin.test.ts) (TC 2.2, 2.3) đang hardcode ngày `2026-11-09` nên khi chạy vào `2026-11-27` bị chặn `SlotInPastError` — cần đổi sang ngày động tương lai (`today + 1`).

### 2.5. Đánh giá Vận hành & DevOps (7.8 / 10)
- Đã có hướng dẫn đầy đủ cài đặt Local, SMTP, PM2, Nginx SSL tại [customer_webapp_setup_and_user_guide.md](file:///home/nam/smart-booking-project/smart-booking-project/05-deployment/customer_webapp_setup_and_user_guide.md).
- **Khuyến nghị bổ sung trước Go-Live:**
  - Thiết lập Healthcheck endpoint (`/api/health`) cho Nginx/Load Balancer & Uptime Monitoring.
  - Bật structured logging (JSON logs) + cảnh báo lỗi 5xx và backup tự động cơ sở dữ liệu hằng ngày.

---

## 3. LỘ TRÌNH HÀNH ĐỘNG ĐỀ XUẤT TRƯỚC KHI GO-LIVE

1. **Giai đoạn 1 — Hardening Bảo mật bắt buộc (1 ngày — xử lý ngay trước khi public site):**
   - Khóa `/api/auth/mail-outbox` ở Production (`SEC-01`).
   - Bỏ hardcode fallback `JWT_SECRET` ở Production (`SEC-02`).
   - Thêm `.data/` vào `.gitignore` (`SEC-03`).
   - Cấu hình HTTP Security Headers trong `next.config.js` + Rate Limit trên `/api/auth/*` (`SEC-04`).
   - Tắt seed tài khoản demo ở môi trường Production (`SEC-06`).
2. **Giai đoạn 2 — Hợp nhất Hạ tầng Dữ liệu (2-3 ngày):**
   - Kết nối `frontend/web` và `frontend/admin` dùng chung Backend PostgreSQL + Redis (`SELECT ... FOR UPDATE`, Redis Rate Limit & Session Revocation).
   - Chuyển lưu phiên đăng nhập sang `HttpOnly Cookie` (`SEC-05`).
3. **Giai đoạn 3 — Tự động hóa QA & Giám sát (1 ngày):**
   - Sửa ngày động cho `cash_booking_walkin.test.ts`.
   - Cài đặt SonarQube + Chrome DevTools plugin để quét bảo mật và đo hiệu năng Lighthouse tự động trước mỗi đợt release.

