# HƯỚNG DẪN THIẾT LẬP SITE & HƯỚNG DẪN SỬ DỤNG NGƯỜI DÙNG
## WEB APP KHÁCH HÀNG — SMART MEETING ROOM BOOKING SYSTEM (`frontend/web`)

**Phiên bản:** 1.0  
**Ngày cập nhật:** 27/11/2026  
**Đơn vị biên soạn:** DevOps Agent, BA Agent & PM Agent

---

# PHẦN A: HƯỚNG DẪN THIẾT LẬP & TRIỂN KHAI SITE (DEV / STAGING / PRODUCTION)

## 1. Yêu cầu hệ thống (Prerequisites)
- **Node.js:** phiên bản `>= 18.17` (khuyến nghị Node 20 LTS hoặc Node 22/23).
- **npm:** phiên bản `>= 9.x`.
- **Cổng mạng (Ports):**
  - Web App Khách hàng (`frontend/web`): cổng mặc định **`3001`**.
  - Web Admin Nội bộ (`frontend/admin`): cổng mặc định **`3000`** (chạy song song không xung đột).
- **SMTP Email Server (Tùy chọn cho Production):** Tài khoản Gmail App Password, SendGrid, AWS SES hoặc Mailgun để gửi email Reset Password / OTP thật. Nếu không cấu hình, hệ thống tự động chạy **UAT Mail Outbox Simulator**.

---

## 2. Cài đặt & Khởi chạy nhanh ở Môi trường Phát triển (Local Development)

```bash
# Bước 1: Di chuyển vào thư mục Web App Khách hàng
cd /home/nam/smart-booking-project/smart-booking-project/frontend/web

# Bước 2: Cài đặt thư viện
npm install

# Bước 3: Tạo file cấu hình môi trường từ file mẫu
cp .env.example .env.local

# Bước 4: Khởi chạy chế độ Development (Port 3001)
npm run dev
```
Sau khi chạy thành công, mở trình duyệt truy cập: **`http://localhost:3001`**

---

## 3. Cấu hình Biến Môi Trường (`.env.local`) & Email SMTP

Chỉnh sửa file `frontend/web/.env.local`:

```env
# Địa chỉ công khai của site (dùng sinh đường dẫn trong Email Quên mật khẩu)
NEXT_PUBLIC_APP_URL=https://booking.smartmeeting.vn
NEXT_PUBLIC_APP_ENV=production

# Khóa bí mật ký phiên đăng nhập JWT (Bắt buộc chuỗi ngẫu nhiên >= 32 ký tự ở Production)
JWT_SECRET=thay-bang-chuoi-ngau-nhien-64-ky-tu-bao-mat-tuyet-doi

# Bảo mật Production (LUÔN để false ở môi trường Production công khai)
ENABLE_UAT_OUTBOX=false
ENABLE_UAT_DEMO_SEED=false

# Cấu hình SMTP gửi Email thật (Ví dụ: Gmail SMTP / SendGrid / AWS SES)
# Nếu để trống SMTP_HOST, hệ thống tự chuyển sang UAT Mail Outbox Simulator
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-system-email@gmail.com
SMTP_PASS=your-16-char-app-password
SMTP_FROM="Smart Meeting Room <your-system-email@gmail.com>"
```

> **Lưu ý khi dùng Gmail SMTP:** Bật xác minh 2 bước (2FA) trên tài khoản Google, tạo **App Password** (16 ký tự) và điền vào `SMTP_PASS`.

---

## 4. Build & Triển khai Production (PM2 + Nginx Reverse Proxy)

### 4.1. Build mã nguồn Production
```bash
cd /home/nam/smart-booking-project/smart-booking-project/frontend/web
npm ci
npm run typecheck
npm run build
```

### 4.2. Chạy nền bền vững với PM2
```bash
npm install -g pm2
pm2 start npm --name "smart-booking-web" -- start
pm2 save
pm2 startup
```

### 4.3. Cấu hình Nginx Reverse Proxy (HTTPS / SSL)
Tạo file `/etc/nginx/sites-available/smart-booking-web`:
```nginx
server {
    listen 80;
    server_name booking.smartmeeting.vn;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```
Kích hoạt cấu hình & cấp chứng chỉ SSL miễn phí với Certbot:
```bash
sudo ln -s /etc/nginx/sites-available/smart-booking-web /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d booking.smartmeeting.vn
```

### 4.4. Sao lưu dữ liệu lưu trữ (`.data/webapp-store.json`)
- Ở chế độ standalone, dữ liệu người dùng, ví tiền, đơn đặt phòng và hộp thư lưu tại `frontend/web/.data/webapp-store.json`.
- Khuyến nghị sao lưu định kỳ thư mục `.data/` hoặc kết nối trực tiếp tới cụm PostgreSQL/Redis theo `src/database/schema_v1.sql`.

---

# PHẦN B: HƯỚNG DẪN SỬ DỤNG DÀNH CHO KHÁCH HÀNG (USER GUIDE)

## 1. Đăng ký tài khoản hội viên mới (`/register`)
1. Bấm nút **Đăng ký** trên thanh điều hướng góc trên bên phải.
2. **Bước 1 — Nhập thông tin:** Điền Họ và tên, Địa chỉ Email, Số điện thoại (định dạng Việt Nam), Mật khẩu ($\ge 6$ ký tự) và Xác nhận mật khẩu, sau đó bấm **Tiếp tục & Nhận mã OTP**.
3. **Bước 2 — Xác thực OTP:** Nhập mã OTP 6 chữ số được gửi tới email/SĐT (hiệu lực 120 giây) rồi bấm **Xác thực & Hoàn tất đăng ký**.
4. Hệ thống tự động tạo tài khoản, khởi tạo Ví thành viên trả trước và đăng nhập sẵn cho bạn.

## 2. Đăng nhập hệ thống (`/login`)
- Nhập **Email** hoặc **Số điện thoại** cùng **Mật khẩu**, bấm **Đăng nhập**.
- *Tài khoản trải nghiệm UAT có sẵn:*
  - Email: `member@smartbooking.vn` (hoặc SĐT: `0901234567`)
  - Mật khẩu: `Member@123456` (Số dư ví sẵn có: `5.000.000đ`)

## 3. Quên mật khẩu & Đặt lại mật khẩu qua Email Token (`/forgot-password` → `/reset-password`)
1. Tại màn hình Đăng nhập, bấm **Quên mật khẩu?**.
2. Nhập địa chỉ Email đã đăng ký và bấm **Gửi Token Khôi Phục Qua Email**.
3. Mở hộp thư Email của bạn *(hoặc bấm **📬 Mở Hộp Thư Test UAT** ngay trên màn hình nếu đang chạy môi trường thử nghiệm)* để nhận liên kết đặt lại mật khẩu kèm mã Token 64 ký tự (hiệu lực 15 phút, chỉ dùng 1 lần).
4. Bấm vào đường dẫn trong email (hoặc dán mã token vào trang `/reset-password`), nhập mật khẩu mới ($\ge 6$ ký tự) và xác nhận.
5. Quay lại `/login` để đăng nhập bằng mật khẩu mới.

## 4. Quản lý thông tin tài khoản (`/account`)
Trang Tài khoản cung cấp 3 khu vực quản lý tập trung:
- **Tab 1 — Thông Tin Cá Nhân & Bảo Mật:**
  - Chỉnh sửa và lưu **Họ và tên**, **Email**, **Số điện thoại**.
  - Đổi mật khẩu bảo mật khi đang đăng nhập.
- **Tab 2 — Thông Tin Đã Booking:**
  - Xem toàn bộ danh sách các đơn phòng đã đặt, trạng thái đơn, mở nhanh **Mã QR Check-in** hoặc chuyển sang **Hủy lịch**.
- **Tab 3 — Ví Thành Viên Trả Trước:**
  - Xem số dư ví, lịch sử giao dịch (Nạp tiền / Thanh toán / Hoàn tiền) và nạp thêm tiền nhanh qua MoMo / VNPAY.

## 5. Tìm phòng họp, Giữ chỗ 10 phút & Thanh toán (`/rooms` → `/rooms/[id]` → `/checkout`)
1. Vào mục **🏢 Tìm phòng**, gõ tên phòng/chi nhánh hoặc bấm các nút lọc nhanh (`≥ 8 người`, `≥ 16 người`, `≥ 25 người`, `Máy chiếu 4K`, `Video Conference`).
2. Bấm **Chọn Phòng & Giờ →** ở phòng đang ở trạng thái **Còn trống**.
3. Chọn ngày sử dụng (**Hôm nay**, **Ngày mai**, **Cuối tuần**, hoặc chọn ngày trên lịch):
   - Nếu chọn **Hôm nay**, hệ thống tự động ẩn các khung giờ đã qua theo giờ Việt Nam.
   - Nếu chọn **Thứ 7 / Chủ Nhật**, hệ thống tự động tính phụ thu cuối tuần **+15%** minh bạch trước khi đặt.
4. Chọn khung giờ trống và bấm **Tiến Hành Giữ Chỗ 10 Phút & Thanh Toán →**.
5. Tại trang Thanh toán (`/checkout`), đồng hồ đếm ngược 10 phút sẽ bắt đầu chạy. Chọn **Ví Thành Viên** hoặc **Cổng thanh toán trực tuyến (VNPAY QR / Ví MoMo)** rồi bấm **Xác Nhận & Thanh Toán**.
6. Ngay sau khi thành công, mã đơn `BKG-...` và **Mã QR Check-in** sẽ xuất hiện.

## 6. Xem Lịch sử đặt phòng, Quét mã QR & Hủy hoàn tiền (`/bookings` → `/bookings/[id]/cancel`)
1. Vào mục **📅 Lịch đặt & QR**:
   - Tab **Sắp Tới**: Xem các lịch họp sắp diễn ra, bấm **📱 Mã QR Check-in** để xuất trình tại quầy Lễ tân hoặc máy quét cửa phòng họp.
   - Tab **Lịch Sử / Đã Hủy**: Tra cứu các đơn đã hoàn thành hoặc đã hủy kèm số tiền đã được hoàn trả.
2. Khi cần hủy lịch, bấm **Hủy Lịch** trên đơn tương ứng:
   - Hệ thống tự động tính và hiển thị công khai tỷ lệ hoàn tiền theo **BRD v1.4**:
     - Hủy trước $\ge 24\text{h}$: **Hoàn 100%** (miễn phạt).
     - Hủy trước $2\text{h} - 24\text{h}$: **Hoàn 80%** (phạt 20%).
     - Hủy sát giờ $< 2\text{h}$: **Hoàn 0%** (phạt 100%).
     - Tối đa 2 lần hủy miễn phạt/tháng (từ lần thứ 3 áp trần hoàn tối đa 70%).
   - Nhập lý do hủy và bấm **Xác Nhận Hủy Đặt Phòng**. Tiền hoàn sẽ được cộng ngay vào Ví thành viên của bạn.

