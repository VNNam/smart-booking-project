# TÀI LIỆU YÊU CẦU NGHIỆP VỤ & ĐẶC TẢ HỆ THỐNG (BRD / SRS)
## WEB APP KHÁCH HÀNG — SMART MEETING ROOM BOOKING SYSTEM

**Phiên bản:** 1.0 (Đồng bộ BRD v1.4 & Mobile App v1.0)  
**Ngày lập:** 27/11/2026  
**Điều phối:** PM Agent  
**Thành phần tham gia hội đồng thiết kế:** PM Agent, Business Analyst (BA) Agent, System Architect Agent, Frontend/UI-UX Lead Agent, Backend & Security Agent, QA/Testing Agent, DevOps Agent.

---

## 1. BIÊN BẢN HỌP HỘI ĐỒNG ĐA AGENT (MULTI-AGENT DESIGN COUNCIL)

### 1.1. Mục tiêu cuộc họp
Thống nhất phạm vi, kiến trúc, luồng nghiệp vụ, bảo mật và trải nghiệm người dùng để xây dựng **Customer Web App (`frontend/web`)** cho khách hàng đặt phòng họp thông minh — đáp ứng trọn vẹn các tính năng quản lý tài khoản, bảo mật quên mật khẩu gửi token qua email, và 100% nghiệp vụ khách hàng đã xây dựng trên ứng dụng Mobile (`frontend/mobile`).

### 1.2. Ý kiến đóng góp & Chốt phương án từ các Agent
| Agent | Phân tích & Đề xuất | Quyết định chốt (Approved) |
| :--- | :--- | :--- |
| **PM Agent** | Cần tách biệt rõ Web App Khách hàng (`frontend/web`, port `3001`) khỏi Web Admin nội bộ (`frontend/admin`, port `3000`) để bảo đảm an toàn phân quyền, dễ triển khai tên miền riêng (`booking.domain.vn` vs `admin.domain.vn`). | Tạo module `frontend/web` độc lập trên Next.js 14 + Tailwind CSS + TypeScript, chia sẻ chuẩn múi giờ VN (`Asia/Ho_Chi_Minh`) và quy tắc tính giá/hủy phòng từ BRD v1.4. |
| **BA Agent** | Đối chiếu 6 màn hình khách hàng trên Mobile App (`Login`, `Register`, `ForgotPassword`, `RoomSearch`, `RoomDetail`, `Checkout`, `BookingHistory`, `CancelBooking`, `Profile`) và bổ sung năng lực quản lý tài khoản đầy đủ trên Web (sửa Email, SĐT, đổi mật khẩu, xem đơn đã booking ngay trong trang Tài khoản). | Đưa toàn bộ 6 luồng Mobile lên Web với UX tối ưu cho màn hình lớn (Desktop/Tablet/Mobile responsive), bổ sung quản lý hồ sơ cá nhân (Email, SĐT, Mật khẩu) & lịch sử đặt phòng hợp nhất. |
| **System Architect** | Thiết kế luồng **Quên mật khẩu gửi Token qua Email** đạt chuẩn bảo mật: sinh token 256-bit (`crypto.randomBytes(32)`), TTL 15 phút, dùng 1 lần (one-time use), chống User Enumeration Attack, hỗ trợ SMTP thật (`SMTP_HOST`) lẫn hộp thư UAT Simulator để test không cần mail server ngoài. | Xây dựng Full-stack Next.js API Routes (`/api/auth/*`, `/api/rooms/*`, `/api/bookings/*`, `/api/account/*`) lưu trữ bền vững bằng JSON File Store trên server (đồng bộ tức thì, không mất dữ liệu khi reload), sẵn sàng trỏ sang PostgreSQL/Redis ở production. |
| **UI/UX Lead** | Giữ ngôn ngữ thiết kế đồng bộ với hệ sinh thái Smart Booking (Dark Slate `#020617` kết hợp Emerald `#10b981` & Sky `#38bdf8`), bổ sung thanh điều hướng trực quan, QR Code Check-in dạng SVG sắc nét, đồng hồ đếm ngược 10 phút giữ chỗ. | Thiết kế giao diện hiện đại, tương thích đa thiết bị, thông báo trạng thái rõ ràng, hỗ trợ phím tắt lọc phòng và quy trình thanh toán 1 chạm. |
| **Security Agent** | Mật khẩu phải hash bằng `scrypt` kèm salt ngẫu nhiên (`crypto.scryptSync`), token JWT/HMAC ký SHA-256, chống trùng đặt phòng bằng `Idempotency-Key` UUIDv4, kiểm tra số dư ví trước khi trừ. | Áp dụng toàn bộ chuẩn bảo mật tại tầng API `frontend/web/lib/serverStore.ts` và `frontend/web/lib/security.ts`. |
| **QA/Testing Agent** | Cần bộ kiểm thử tự động bao phủ: Đăng ký + OTP, Đăng nhập, Quên mật khẩu + gửi token email + Đặt lại mật khẩu, Cập nhật Email/SĐT, Tìm phòng & ẩn slot quá khứ giờ VN, Đặt phòng trừ ví & Hủy hoàn tiền phân tầng BRD v1.4. | Viết test suite Jest `test/web/customer_webapp.test.ts` + kiểm tra TypeScript + kiểm tra `next build` + kiểm thử trực tiếp API HTTP trên server thật. |

---

## 2. PHẠM VI CHỨC NĂNG (FUNCTIONAL REQUIREMENTS)

### 2.1. Phân hệ Xác thực & Bảo mật Tài khoản (IAM)
- **FR-01 — Đăng ký tài khoản mới (`/register`):**
  - Nhập: Họ và tên, Địa chỉ Email, Số điện thoại (chuẩn VN 10 chữ số), Mật khẩu ($\ge 6$ ký tự), Xác nhận mật khẩu.
  - Kiểm tra trùng lặp Email hoặc Số điện thoại (trả mã `409 Conflict` nếu đã tồn tại).
  - Bước 2 xác thực mã OTP 6 chữ số (hiệu lực 120 giây, hỗ trợ gửi lại khi hết hạn).
  - Sau khi xác thực thành công: tự động tạo tài khoản vai trò `CUSTOMER` và khởi tạo Ví thành viên trả trước.
- **FR-02 — Đăng nhập (`/login`):**
  - Hỗ trợ đăng nhập bằng **Email** hoặc **Số điện thoại** cùng mật khẩu.
  - Trả về phiên đăng nhập hợp lệ (Signed Bearer Token + thông tin hồ sơ người dùng).
  - Khóa truy cập nếu tài khoản bị vô hiệu hóa (`isActive = false`).
- **FR-03 — Quên mật khẩu & Gửi Token qua Email (`/forgot-password` & `/reset-password`):**
  - Người dùng nhập Email đã đăng ký tại `/forgot-password`.
  - Hệ thống tạo Reset Token ngẫu nhiên 64 ký tự hex (256-bit), thời hạn **15 phút**.
  - Gửi email chứa đường dẫn `/reset-password?token=<TOKEN>&email=<EMAIL>` và mã token rõ ràng:
    - Nếu cấu hình biến môi trường SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`), gửi email thật qua SMTP.
    - Ở môi trường Dev/UAT (chưa có SMTP), hệ thống tự động ghi vào **Mail Outbox Simulator** (xem trực tiếp tại `/api/auth/mail-outbox` hoặc nút *"Mở Hộp Thư Test UAT"* trên giao diện) để kiểm thử toàn trình.
  - Tại `/reset-password`: người dùng bấm link từ email (tự điền sẵn token & email) hoặc nhập tay token, nhập mật khẩu mới ($\ge 6$ ký tự). Hệ thống xác thực token hợp lệ & còn hạn, cập nhật mật khẩu mới (hash scrypt), và hủy token ngay lập tức (chống dùng lại).

### 2.2. Phân hệ Quản lý Thông tin Tài khoản (`/account`)
- **FR-04 — Quản lý thông tin cá nhân:**
  - Hiển thị đầy đủ: Họ và tên, Email, Số điện thoại, Hạng hội viên, Ngày tham gia.
  - Cho phép chỉnh sửa và lưu trực tiếp: **Họ và tên**, **Email**, **Số điện thoại**.
  - Validate định dạng email, số điện thoại và kiểm tra không trùng với tài khoản khác.
- **FR-05 — Đổi mật khẩu bảo mật:**
  - Yêu cầu nhập mật khẩu hiện tại, mật khẩu mới ($\ge 6$ ký tự) và xác nhận mật khẩu mới.
- **FR-06 — Quản lý Ví thành viên trả trước:**
  - Xem số dư ví hiện tại, lịch sử biến động số dư (Nạp tiền / Thanh toán phòng / Hoàn tiền hủy phòng).
  - Nạp tiền nhanh vào ví (500.000đ / 1.000.000đ / 2.000.000đ / số tiền tùy chọn) qua cổng MoMo / VNPAY.
- **FR-07 — Thông tin các đơn đã Booking tích hợp trong Tài khoản:**
  - Hiển thị thống kê tổng số đơn đặt phòng, số lần hủy miễn phạt còn lại trong tháng (`X/2`).
  - Liệt kê các đơn đặt phòng gần nhất & liên kết trực tiếp tới Mã QR Check-in và Hủy phòng.

### 2.3. Phân hệ Nghiệp vụ Khách hàng (Đồng bộ 100% từ Mobile App)
- **FR-08 — Tìm kiếm & Lọc phòng họp thông minh (`/rooms` & Trang chủ `/`):**
  - Tìm kiếm theo tên phòng, chi nhánh/tòa nhà.
  - Lọc nhanh theo sức chứa (`≥ 8`, `≥ 16`, `≥ 25` người) và tiện ích (`Máy chiếu 4K`, `Bảng trắng`, `Video Conference`).
  - Hiển thị trạng thái thời gian thực: `Còn trống (AVAILABLE)`, `Đang giữ chỗ (LOCKED_PENDING_ONLINE)`, `Đã đặt (BOOKED)`.
- **FR-09 — Chi tiết phòng & Chọn khung giờ (`/rooms/[id]`):**
  - Chọn ngày đặt (Hôm nay / Ngày mai / Cuối tuần / Chọn ngày trên lịch).
  - Áp dụng **QIC Business Rules theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`)**:
    - Nếu chọn **Hôm nay**: tự động ẩn các khung giờ đã trôi qua.
    - Nếu chọn **Ngày mai / Tương lai**: hiển thị đủ các khung giờ hoạt động (`08:00 - 20:00`).
    - Nếu chọn **Thứ 7 / Chủ Nhật**: tự động áp dụng hệ số phụ thu cuối tuần **+15%**.
  - Hiển thị bảng chính sách hủy phòng phân tầng BRD v1.4.
- **FR-10 — Giữ chỗ 10 phút & Thanh toán đa phương thức (`/checkout`):**
  - Đồng hồ đếm ngược 10 phút (`CountdownTimer`); hết giờ tự động khóa nút thanh toán và nhả phòng.
  - Tự sinh `Idempotency-Key` UUIDv4 cho mỗi lượt thanh toán (chống double-charge).
  - Hỗ trợ 2 phương thức: **Ví thành viên trả trước** (trừ tiền thật trên số dư ví, chặn nếu không đủ tiền) và **Cổng thanh toán trực tuyến** (`VNPAY QR` / `Ví MoMo`).
  - Sau khi thanh toán thành công: tạo đơn trạng thái `CONFIRMED`, sinh mã đơn `BKG-...` và mã **QR Check-in**, chuyển sang lịch sử đặt phòng.
- **FR-11 — Lịch sử đặt phòng & Mã QR Check-in (`/bookings`):**
  - Phân tách 2 tab: **Sắp tới (Upcoming)** và **Lịch sử (Past)**.
  - Mở Modal **Mã QR Check-in** hiển thị mã QR dạng SVG + mã token để lễ tân quét mở cửa phòng.
- **FR-12 — Hủy đặt phòng & Hoàn tiền phân tầng (`/bookings/[id]/cancel`):**
  - Tính tự động tỷ lệ hoàn tiền theo BRD v1.4:
    - Hủy trước $\ge 24\text{h}$: Hoàn **100%** (Phạt 0%).
    - Hủy trước $2\text{h} - 24\text{h}$: Hoàn **80%** (Phạt 20%).
    - Hủy sát giờ $< 2\text{h}$: Hoàn **0%** (Phạt 100%).
    - Giới hạn chống găm phòng: tối đa **2 lần hủy miễn phạt/tháng**; từ lần thứ 3 trở đi áp trần hoàn tối đa **70%** (phạt phụ trội 30%).
  - Yêu cầu nhập lý do hủy; sau khi xác nhận sẽ chuyển trạng thái đơn sang `CANCELLED` và cộng hoàn tiền trực tiếp vào Ví thành viên.

---

## 3. YÊU CẦU PHI CHỨC NĂNG (NON-FUNCTIONAL REQUIREMENTS)
- **Bảo mật:** Hash mật khẩu `scrypt` + salt 16-byte; Reset token 256-bit TTL 15 phút dùng 1 lần; Token phiên ký HMAC-SHA256.
- **Hiệu năng & Tương thích:** Next.js 14 SSR/Static optimization, Responsive 100% trên Desktop, Tablet, Mobile browser.
- **Tính bền vững dữ liệu:** Dữ liệu người dùng, token reset, ví tiền, đơn đặt phòng và hộp thư test được lưu bền vững trên server file store (`.data/webapp-store.json`) và sẵn sàng kết nối PostgreSQL/Redis.
- **Múi giờ nghiệp vụ:** Toàn bộ xử lý ngày/giờ tuân thủ chuẩn `Asia/Ho_Chi_Minh` (UTC+7).

