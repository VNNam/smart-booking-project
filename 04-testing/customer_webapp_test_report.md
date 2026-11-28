# BÁO CÁO KIỂM THỬ CHẤT LƯỢNG (QA & TEST REPORT)
## WEB APP KHÁCH HÀNG (`frontend/web`) — SMART MEETING ROOM BOOKING SYSTEM

**Ngày kiểm thử:** 27/11/2026  
**Phụ trách:** QA/Testing Agent & PM Agent  
**Môi trường kiểm thử:** Next.js 14.2.35 Production Build (`port 3001`), Node.js v23.6.0, Jest TypeScript Runner

---

## 1. TỔNG HỢP KẾT QUẢ KIỂM THỬ

| Hạng mục kiểm thử | Công cụ / Script | Số lượng Case | Kết quả |
| :--- | :--- | :---: | :---: |
| TypeScript Static Typecheck (`frontend/web`) | `npx tsc --noEmit` | Toàn bộ 35+ file | **PASS (0 lỗi)** |
| Next.js Production Build (`frontend/web`) | `npm run build` | 13 Static Pages + 13 API Routes | **PASS (Exit Code 0)** |
| Unit Tests — Customer Web App | `npx jest test/web/customer_webapp.test.ts` | 7/7 tests | **PASS (100%)** |
| Regression Unit Tests (businessTime + quota_accounting) | `npx jest` | 18/18 tests | **PASS (100%)** |
| Live E2E HTTP Integration Tests (`:3001`) | `node 04-testing/e2e_customer_webapp.mjs` | 21/21 assertions | **PASS (100%)** |

> *Ghi chú QA:* Suite cũ `test/services/cash_booking_walkin.test.ts` (TC 2.2, 2.3) đang hardcode ngày `2026-11-09` nên khi chạy vào ngày `2026-11-27` bị hệ thống chặn đúng luật `SlotInPastError` (không liên quan tới `frontend/web`).

---

## 2. CHI TIẾT CÁC KỊCH BẢN KIỂM THỬ ĐÃ THỰC THI

### 2.1. Unit Tests (`test/web/customer_webapp.test.ts`)
| Mã TC | Nội dung kiểm thử | Kết quả |
| :--- | :--- | :---: |
| `TC-WEB-AUTH-01` | Hash mật khẩu bằng `crypto.scryptSync` + salt 16-byte và xác thực bằng `timingSafeEqual` | **PASS** |
| `TC-WEB-AUTH-02` | Sinh mã OTP 6 chữ số và Reset Token 256-bit (64 ký tự hex ngẫu nhiên không trùng) | **PASS** |
| `TC-WEB-AUTH-03` | Ký & xác thực JWT HMAC-SHA256 hợp lệ; từ chối token bị chỉnh sửa | **PASS** |
| `TC-WEB-AUTH-04` | Validate định dạng Email và Số điện thoại Việt Nam (`0...` / `+84...`) | **PASS** |
| `TC-WEB-SLOT-01` | QIC Rule theo giờ VN (`Asia/Ho_Chi_Minh`): ẩn slot đã qua trong ngày hiện tại, mở đủ 5 slot ngày mai, trả rỗng ngày quá khứ | **PASS** |
| `TC-WEB-PRICE-01` | Tính giá ngày thường (1.0x = 700.000đ) và phụ thu cuối tuần Thứ 7/CN (+15% = 805.000đ) | **PASS** |
| `TC-WEB-CANCEL-01` | Chính sách hủy đa tầng BRD v1.4 ($\ge 24\text{h}$: 100%, $2\text{h}-24\text{h}$: 80%, $<2\text{h}$: 0%, quá 2 lần/tháng: trần hoàn 70%) | **PASS** |

### 2.2. Live E2E HTTP Tests (`04-testing/e2e_customer_webapp.mjs` trên server thực `127.0.0.1:3001`)
1. `POST /api/auth/otp` → Sinh & gửi OTP 6 chữ số thành công (`HTTP 200`).
2. `POST /api/auth/register` → Xác thực OTP, tạo tài khoản + khởi tạo ví thành viên (`HTTP 201`).
3. `POST /api/auth/forgot-password` → Sinh Reset Token 256-bit (TTL 15 phút) & đẩy email (`HTTP 200`).
4. `GET /api/auth/mail-outbox` → Xác nhận email chứa đầy đủ `resetToken` và `resetLink`.
5. `POST /api/auth/reset-password` → Đặt lại mật khẩu mới thành công (`HTTP 200`).
6. `POST /api/auth/reset-password` (Replay) → Chặn dùng lại token lần thứ 2 (`HTTP 400`, One-time use).
7. `POST /api/auth/login` → Đăng nhập thành công với mật khẩu mới (`HTTP 200`).
8. `PUT /api/account/profile` → Cập nhật thành công Họ tên, Email mới, Số điện thoại mới (`HTTP 200`).
9. `POST /api/account/wallet` → Nạp `2.000.000đ` vào ví thành viên qua MoMo (`HTTP 200`).
10. `GET /api/rooms?minCapacity=8&projector=true` → Lọc phòng họp theo sức chứa & tiện ích (`HTTP 200`).
11. `POST /api/bookings` (với `Idempotency-Key`) → Trừ tiền ví thành công, tạo đơn `CONFIRMED` và sinh `qrCodeToken` (`HTTP 201`).
12. `POST /api/bookings` (Replay cùng `Idempotency-Key`) → Trả lại đơn cũ `idempotentReplay: true`, không trừ tiền 2 lần (`HTTP 200`).
13. `POST /api/bookings/[id]/cancel` → Hủy đơn trước $\ge 24\text{h}$ hoàn 100% tiền về lại ví `2.000.000đ` (`HTTP 200`).
14. SSR Render Check → Toàn bộ 8 trang chính (`/`, `/rooms`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/account`, `/bookings`) trả về `HTTP 200 OK`.

---

## 3. KẾT LUẬN NGHIỆM THU QA
Toàn bộ tiêu chí chức năng, bảo mật (scrypt, JWT, 256-bit one-time reset token, chống double-spending Idempotency-Key) và nghiệp vụ đồng bộ Mobile App (BRD v1.4) đều đạt **100% PASS**, sẵn sàng bàn giao triển khai.
