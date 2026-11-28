# KIẾN TRÚC KỸ THUẬT & THIẾT KẾ HỆ THỐNG
## WEB APP KHÁCH HÀNG (`frontend/web`) — SMART MEETING ROOM BOOKING SYSTEM

**Phiên bản:** 1.0  
**Ngày lập:** 27/11/2026  
**Chủ trì:** System Architect Agent & Backend/Frontend Lead Agents

---

## 1. TỔNG QUAN KIẾN TRÚC HỆ SINH THÁI

Hệ thống Smart Meeting Room Booking gồm 3 kênh giao diện độc lập cùng dùng chung chuẩn nghiệp vụ (BRD v1.4):
1. **Web App Khách hàng (`frontend/web`)** — Port `3001`: Dành cho khách hàng cá nhân/hội viên doanh nghiệp tìm phòng, đặt phòng, thanh toán, quản lý tài khoản và quên mật khẩu qua email.
2. **Web Admin Nội bộ (`frontend/admin`)** — Port `3000`: Dành cho Quản trị viên, Lễ tân (thu tiền mặt tại quầy), Kế toán đối soát.
3. **Mobile App (`frontend/mobile`)** — Expo React Native: Ứng dụng di động cho khách hàng.

```mermaid
flowchart TB
    subgraph Clients["Kênh Người Dùng"]
        WebUser["Web App Khách Hàng\n(frontend/web :3001)"]
        MobileUser["Mobile App Khách Hàng\n(frontend/mobile)"]
        AdminUser["Web Admin & Kế Toán\n(frontend/admin :3000)"]
    end

    subgraph CustomerWebApp["Kiến trúc Next.js 14 - frontend/web"]
        Pages["Pages Layer\n/, /rooms, /rooms/[id], /checkout,\n/bookings, /bookings/[id]/cancel,\n/account, /login, /register,\n/forgot-password, /reset-password"]
        APIRoutes["Next.js API Routes (/api/*)\n- /api/auth/register, login, otp\n- /api/auth/forgot-password, reset-password\n- /api/auth/mail-outbox\n- /api/account/profile, password, wallet\n- /api/rooms, /api/bookings, /api/bookings/[id]/cancel"]
        DomainLib["Core Libraries (lib/)\n- security.ts (scrypt, HMAC JWT, 256-bit token)\n- emailService.ts (SMTP / Mail Outbox Simulator)\n- vnTime.ts (Asia/Ho_Chi_Minh UTC+7)\n- bookingRules.ts (Pricing +15% weekend, BRD v1.4 Cancel)\n- serverStore.ts (Persistent JSON Data Store)"]
    end

    subgraph External["Dịch vụ Ngoài & Lưu trữ"]
        SMTP["SMTP Email Server\n(Gmail / SendGrid / AWS SES)\nhoặc UAT Mail Outbox"]
        Store[("Persistent Data Store\n.data/webapp-store.json\n(Sẵn sàng PostgreSQL/Redis)")]
        PaymentGW["Cổng Thanh Toán\nMoMo API v3 / VNPAY QR"]
    end

    WebUser --> Pages
    Pages --> APIRoutes
    APIRoutes --> DomainLib
    DomainLib --> Store
    DomainLib --> SMTP
    DomainLib --> PaymentGW
```

---

## 2. SƠ ĐỒ TUẦN TỰ CÁC LUỒNG NGHIỆP VỤ CỐT LÕI

### 2.1. Luồng Đăng ký Tài khoản & Xác thực OTP
```mermaid
sequenceDiagram
    autonumber
    actor User as Khách hàng
    participant UI as /register
    participant API as /api/auth/otp & /api/auth/register
    participant Store as ServerStore + MailOutbox

    User->>UI: Nhập Họ tên, Email, SĐT, Mật khẩu
    UI->>API: POST /api/auth/otp (email, phone)
    API->>Store: Kiểm tra trùng Email/SĐT
    alt Đã tồn tại
        API-->>UI: 409 Conflict (Email/SĐT đã đăng ký)
    else Hợp lệ
        API->>Store: Sinh OTP 6 số (TTL 120s) + Ghi MailOutbox
        API-->>UI: 200 OK (expiresInSeconds: 120)
        User->>UI: Nhập mã OTP 6 số
        UI->>API: POST /api/auth/register (fullName, email, phone, password, otpCode)
        API->>Store: Verify OTP -> Hash password (scrypt) -> Tạo User + Ví trả trước
        API-->>UI: 201 Created (token + user profile)
        UI-->>User: Tự động đăng nhập & chuyển tới /rooms
    end
```

### 2.2. Luồng Quên Mật Khẩu & Gửi Token Qua Email
```mermaid
sequenceDiagram
    autonumber
    actor User as Khách hàng
    participant ForgotUI as /forgot-password
    participant ResetUI as /reset-password
    participant API as /api/auth/forgot-password & /reset-password
    participant Mail as EmailService (SMTP / Outbox)
    participant Store as ServerStore

    User->>ForgotUI: Nhập Email đăng ký
    ForgotUI->>API: POST /api/auth/forgot-password { email }
    API->>Store: Tìm user theo email
    alt Email tồn tại
        API->>Store: Sinh token 64-hex (256-bit), TTL = 15 phút
        API->>Mail: Gửi email chứa Reset Link + Token
        Mail-->>User: Email gửi tới SMTP thật (hoặc lưu UAT Mail Outbox)
    end
    API-->>ForgotUI: 200 OK (Thông báo chung chống User Enumeration)
    User->>ResetUI: Mở link /reset-password?token=...&email=...
    User->>ResetUI: Nhập mật khẩu mới & xác nhận
    ResetUI->>API: POST /api/auth/reset-password { email, token, newPassword }
    API->>Store: Xác thực token khớp email & chưa hết hạn & chưa dùng
    API->>Store: Cập nhật passwordHash (scrypt) + Đánh dấu token đã sử dụng
    API-->>ResetUI: 200 OK (Đặt lại mật khẩu thành công)
```

### 2.3. Luồng Đặt Phòng, Giữ Chỗ 10 Phút & Hủy Hoàn Tiền Phân Tầng
```mermaid
sequenceDiagram
    autonumber
    actor User as Khách hàng
    participant UI as /rooms/[id] -> /checkout -> /bookings
    participant API as /api/bookings & /api/bookings/[id]/cancel
    participant Rules as bookingRules.ts (BRD v1.4)
    participant Store as ServerStore

    User->>UI: Chọn phòng, ngày, khung giờ hợp lệ (ẩn giờ quá khứ VN)
    UI->>UI: Tính tạm phí (x1.15 nếu Thứ 7/CN)
    UI->>UI: Mở /checkout kèm CountdownTimer 10 phút + Idempotency-Key UUIDv4
    User->>UI: Chọn Ví trả trước / MoMo / VNPAY -> Thanh toán
    UI->>API: POST /api/bookings (Header: Idempotency-Key, Bearer Token)
    API->>Store: Kiểm tra Idempotency-Key & số dư ví (nếu dùng ví)
    API->>Store: Trừ ví + Tạo Booking CONFIRMED + Sinh QR Token
    API-->>UI: 201 Created (bookingCode, qrCodeToken)
    Note over User,Store: Khi khách yêu cầu hủy lịch
    User->>UI: Vào /bookings/[id]/cancel, nhập lý do hủy
    UI->>Rules: Tính hoàn tiền (>=24h: 100%, 2-24h: 80%, <2h: 0%, cap 70% nếu >=2 lần/tháng)
    UI->>API: POST /api/bookings/[id]/cancel { reason }
    API->>Store: Đổi trạng thái CANCELLED + Cộng hoàn tiền vào Ví thành viên
    API-->>UI: 200 OK (refundAmount, penaltyFee, newWalletBalance)
```

---

## 3. THIẾT KẾ CẤU TRÚC THƯ MỤC `frontend/web`

```text
frontend/web/
├── package.json                    # Next.js 14, React 18, Tailwind CSS, TypeScript, nodemailer
├── next.config.js
├── tailwind.config.js
├── postcss.config.js
├── tsconfig.json
├── .env.example                    # Mẫu cấu hình SMTP, APP_URL, JWT_SECRET
├── styles/globals.css
├── lib/
│   ├── vnTime.ts                   # Múi giờ nghiệp vụ Asia/Ho_Chi_Minh (UTC+7)
│   ├── security.ts                 # scrypt password hashing, HMAC-SHA256 token, 256-bit reset token
│   ├── bookingRules.ts             # Chính sách giá (+15% cuối tuần) & Hủy hoàn tiền phân tầng BRD v1.4
│   ├── emailService.ts             # Gửi email SMTP (nodemailer) + UAT Mail Outbox Simulator
│   ├── serverStore.ts              # Persistent JSON Store (users, rooms, bookings, otps, resetTokens, mailOutbox)
│   └── clientAuth.ts               # Quản lý phiên đăng nhập trên trình duyệt
├── components/
│   ├── WebHeader.tsx               # Header điều hướng (Tìm phòng, Lịch đặt, Tài khoản, Hộp thư UAT)
│   ├── CountdownTimer.tsx          # Đồng hồ đếm ngược giữ chỗ 10 phút
│   └── QrCodeSvg.tsx               # Sinh mã QR Check-in dạng SVG sắc nét
└── pages/
    ├── _app.tsx
    ├── index.tsx                   # Trang chủ & Tìm phòng họp thông minh
    ├── rooms/
    │   ├── index.tsx               # Danh sách & Lọc phòng họp
    │   └── [id].tsx                # Chi tiết phòng, chọn ngày/khung giờ (QIC rules)
    ├── checkout.tsx                # Thanh toán đa phương thức + Đếm ngược 10 phút
    ├── bookings/
    │   ├── index.tsx               # Lịch sử đặt phòng & Modal QR Check-in
    │   └── [id]/cancel.tsx         # Hủy đặt phòng & Hoàn tiền phân tầng BRD v1.4
    ├── account.tsx                 # Quản lý tài khoản (Thông tin cá nhân, Đổi MK, Ví tiền, Lịch sử booking)
    ├── login.tsx                   # Đăng nhập (Email / SĐT)
    ├── register.tsx                # Đăng ký tài khoản + Xác thực OTP 2 bước
    ├── forgot-password.tsx         # Quên mật khẩu gửi token qua email + Xem hộp thư UAT
    ├── reset-password.tsx          # Đặt lại mật khẩu bằng token từ email
    └── api/
        ├── auth/
        │   ├── register.ts
        │   ├── login.ts
        │   ├── otp.ts
        │   ├── forgot-password.ts
        │   ├── reset-password.ts
        │   └── mail-outbox.ts
        ├── account/
        │   ├── profile.ts
        │   ├── password.ts
        │   └── wallet.ts
        ├── rooms/
        │   ├── index.ts
        │   └── [id].ts
        └── bookings/
            ├── index.ts
            └── [id]/cancel.ts
```

---

## 4. HỢP ĐỒNG API (API CONTRACTS)

| Method | Endpoint | Xác thực | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/otp` | Public | Gửi mã OTP 6 số cho đăng ký tài khoản (TTL 120s) |
| `POST` | `/api/auth/register` | Public | Xác thực OTP & tạo tài khoản khách hàng + ví trả trước |
| `POST` | `/api/auth/login` | Public | Đăng nhập bằng Email hoặc SĐT, trả Bearer Token |
| `POST` | `/api/auth/forgot-password` | Public | Sinh reset token 256-bit (TTL 15p) và gửi email |
| `POST` | `/api/auth/reset-password` | Public | Xác thực token email & cập nhật mật khẩu mới |
| `GET` | `/api/auth/mail-outbox` | Dev/UAT | Tra cứu email gửi đi trong môi trường test (khi chưa bật SMTP thật) |
| `GET/PUT` | `/api/account/profile` | Bearer | Xem và cập nhật Họ tên, Email, Số điện thoại |
| `POST` | `/api/account/password` | Bearer | Đổi mật khẩu khi đang đăng nhập |
| `POST` | `/api/account/wallet` | Bearer | Nạp tiền vào ví thành viên trả trước |
| `GET` | `/api/rooms` | Public | Danh sách phòng họp kèm trạng thái & bộ lọc |
| `GET` | `/api/rooms/[id]` | Public | Chi tiết phòng & khung giờ khả dụng theo ngày |
| `GET/POST` | `/api/bookings` | Bearer | Xem lịch sử đặt phòng / Tạo đơn đặt phòng (hỗ trợ `Idempotency-Key`) |
| `POST` | `/api/bookings/[id]/cancel` | Bearer | Hủy đơn đặt phòng & hoàn tiền phân tầng vào ví |

