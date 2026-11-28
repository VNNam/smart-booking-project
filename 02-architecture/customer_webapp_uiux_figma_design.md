# TÀI LIỆU THIẾT KẾ CHI TIẾT UX/UI & WIREFRAME CHUẨN FIGMA
## FRONT-END SITE KHÁCH HÀNG (`frontend/web`) — LIGHT MODERN HOSPITALITY EDITION

- **Phiên bản:** 2.0 (Redesign từ Dark Slate sang Light Modern Hospitality + Room Photography Gallery + Admin Image Sync)
- **Live Figma Design File:** https://www.figma.com/design/nQzlNLZ7a4iCRjUxchJ2AR (`Smart Meeting Room — Customer Web App (Light Mode UI & Wireframes)`)
- **Ngày lập:** 28/11/2026
- **Điều phối:** PM Agent
- **Đội ngũ thiết kế:** UX/UI Specialist Agent, Frontend Lead Agent, System Architect Agent, Accessibility/QA Agent.
- **Công cụ & Skill tham chiếu:**
  - `image-generator` (Antigravity Subagent): Sinh 4 bộ ảnh nội thất phòng họp thực tế chất lượng cao.
  - `a11y-debugging` (Skill kiểm chuẩn độ tương phản màu WCAG AA & khả năng tiếp cận).
  - Đề xuất tích hợp **Figma Plugin** (`antigravity-plugins-partners/plugin/figma`) & **Mobbin Plugin** (`antigravity-plugins-partners/plugin/mobbin`) để đồng bộ Figma File trực tiếp và Code Connect.

---

## 1. CHẨN ĐOÁN UX/UI HIỆN TRẠNG & MỤC TIÊU CẢI TIẾN

| Vấn đề người dùng phản ánh | Tác động UX/Chuyển đổi | Giải pháp Thiết kế v2.0 |
| :--- | :--- | :--- |
| **Màu sắc quá tối** (Dark Slate `#020617`) | Gây cảm giác nặng nề như phần mềm kỹ thuật nội bộ, khó đọc lâu trên điện thoại ngoài trời, giảm niềm tin khi đặt không gian dịch vụ. | Chuyển sang **Light Modern Hospitality Theme**: nền trắng `#FFFFFF` & xám ngọc `#F8FAFC`, chữ `#0F172A` (tương phản 15.8:1 vượt chuẩn WCAG AAA), điểm nhấn **Emerald `#059669`** & **Ocean Blue `#2563EB`**. |
| **Mô tả phòng chưa có hình ảnh** | Khách hàng không hình dung được không gian, ánh sáng, bố trí bàn họp → tỷ lệ bỏ trang (bounce rate) cao. | Bổ sung **Hero Gallery ảnh 16:9 sắc nét**, badge loại phòng/trạng thái nổi trên ảnh, **Gallery đa ảnh (thumbnails + lightbox)** ở trang chi tiết phòng. |
| **Chưa thay đổi được ảnh phòng từ Web Admin** | Khi nâng cấp nội thất hoặc mở phòng mới, vận hành không tự cập nhật ảnh được mà phải sửa code. | Thiết kế **Shared Room Media Catalog** (`frontend/shared/room-media.json`) + API đồng bộ 2 chiều: Admin tải ảnh mới (Upload file ảnh Base64/File hoặc dán URL) trên `/admin/rooms` → **Site Khách hàng (`/rooms`, `/rooms/[id]`) tự động cập nhật ảnh tức thì**. |

---

## 2. DESIGN SYSTEM & DESIGN TOKENS (FIGMA VARIABLES SPEC)

### 2.1. Bảng màu chuẩn (Light Theme Color Tokens)
| Figma Token | Hex | Vai trò sử dụng | Độ tương phản trên `#FFFFFF` |
| :--- | :---: | :--- | :---: |
| `bg/canvas` | `#F8FAFC` | Nền trang tổng thể (Slate 50) | — |
| `bg/surface` | `#FFFFFF` | Nền Card, Modal, Header, Input | — |
| `bg/subtle` | `#F1F5F9` | Nền chip tiện ích, bảng phụ | — |
| `border/default` | `#E2E8F0` | Viền card, phân tách nhẹ | — |
| `text/primary` | `#0F172A` | Tiêu đề, nội dung chính (Slate 900) | **15.8 : 1 (AAA)** |
| `text/secondary` | `#475569` | Mô tả, nhãn phụ (Slate 600) | **7.5 : 1 (AAA)** |
| `brand/primary` | `#059669` | CTA chính, giá nổi bật (Emerald 600) | **4.8 : 1 (AA)** |
| `brand/primary-hover` | `#047857` | Trạng thái Hover CTA (Emerald 700) | **6.1 : 1 (AA+)** |
| `brand/accent` | `#2563EB` | Liên kết, mã đơn, badge thông tin | **5.1 : 1 (AA)** |
| `status/available` | `#DCFCE7` / `#15803D` | Badge phòng Còn trống | **6.2 : 1** |
| `status/warning` | `#FEF3C7` / `#B45309` | Badge Giữ chỗ 10 phút / Phụ thu cuối tuần | **5.4 : 1** |
| `status/danger` | `#FEE2E2` / `#B91C1C` | Nút Hủy phòng / Cảnh báo | **6.4 : 1** |

### 2.2. Typography & Spacing (Figma Auto-Layout Rules)
- **Font Family:** `Inter, system-ui, -apple-system, sans-serif` (chữ số giá dùng `tabular-nums`).
- **Scale:** `H1: 32px/800`, `H2: 20px/700`, `Card Title: 18px/700`, `Body: 14px/400`, `Caption/Badge: 12px/600`.
- **Border Radius:** Card `20px` (`rounded-2xl`), Modal/Hero `24px` (`rounded-3xl`), Button/Input `12px` (`rounded-xl`), Badge `9999px` (`rounded-full`).
- **Elevation:** `shadow-sm` mặc định, `hover:shadow-xl hover:-translate-y-0.5` cho Room Card.

---

## 3. FIGMA WIREFRAMES — CẤU TRÚC FRAMES & LAYOUT CHI TIẾT

### Frame 01: Trang Chủ & Khám Phá Không Gian (`Desktop 1440×900` / `Mobile 390×844`)
```text
+----------------------------------------------------------------------------------+
| [SB] Smart Meeting Room    |  Tìm phòng  |  Lịch đặt & QR  |  Tài khoản  | [User]|
+----------------------------------------------------------------------------------+
| HERO SECTION (Nền gradient trắng -> xanh ngọc nhẹ #ECFDF5, ảnh phòng bên phải)   |
|  [Badge: Không gian họp chuẩn doanh nghiệp]                                      |
|  Đặt Phòng Họp Chuyên Nghiệp Trong 30 Giây          +-------------------------+  |
|  Mô tả ngắn gọn, sáng rõ, dễ đọc...                 |   [Ảnh Hero 16:9]       |  |
|  [🔍 Tìm & Đặt Phòng Ngay]  [✨ Đăng Ký Hội Viên]    |   Phòng Executive Tokyo |  |
|                                                     +-------------------------+  |
+----------------------------------------------------------------------------------+
| PHÒNG HỌP NỔI BẬT (Grid 4 cột — đồng bộ ảnh trực tiếp từ Web Admin)              |
| +-------------------+ +-------------------+ +-------------------+ +------------+ |
| | [Ảnh 16:9]        | | [Ảnh 16:9]        | | [Ảnh 16:9]        | | [Ảnh 16:9] | |
| | ● Còn trống       | | ● Còn trống       | | ● Còn trống       | | ⏳ Giữ chỗ  | |
| | Room Alpha        | | Boardroom Tokyo   | | Grand New York    | | Studio SG  | |
| | 350.000đ/giờ  [→] | | 650.000đ/giờ  [→] | | 1.200.000đ/g  [→] | | 420.000đ/g | |
| +-------------------+ +-------------------+ +-------------------+ +------------+ |
+----------------------------------------------------------------------------------+
```

### Frame 02: Danh Sách Phòng Họp Có Hình Ảnh & Bộ Lọc (`/rooms`)
```text
+----------------------------------------------------------------------------------+
| Tìm Phòng Họp Thông Minh                                                         |
| [ 🔍 Tìm theo tên phòng, chi nhánh...                                          ] |
| [👥 ≥ 8 người] [👥 ≥ 16 người] [👥 ≥ 25 người] [📽️ Máy chiếu 4K] [📹 Video Conf] |
+----------------------------------------------------------------------------------+
| +--------------------------------------+  +------------------------------------+ |
| | [  ẢNH PHÒNG 16:9 FULL-BLEED        ] |  | [  ẢNH PHÒNG 16:9 FULL-BLEED     ] | |
| | [Tag: STANDARD]        [● Còn trống ] |  | [Tag: EXECUTIVE]     [● Còn trống] | |
| | Meeting Room Alpha                    |  | Executive Boardroom Tokyo          | |
| | 📍 Chi nhánh Quận 1 (Tầng 12)         |  | 📍 Chi nhánh Cầu Giấy (Tầng 8)     | |
| | Mô tả ngắn 2 dòng rõ ràng...          |  | Mô tả ngắn 2 dòng rõ ràng...       | |
| | [👥 8 chỗ] [📽️ Máy chiếu] [📝 Bảng]    |  | [👥 16 chỗ] [📽️ 4K] [📹 Video Conf] | |
| |---------------------------------------|  |------------------------------------| |
| | 350.000đ / giờ     [Chọn Phòng & Giờ] |  | 650.000đ / giờ  [Chọn Phòng & Giờ] | |
| +--------------------------------------+  +------------------------------------+ |
+----------------------------------------------------------------------------------+
```

### Frame 03: Chi Tiết Phòng Họp + Gallery Ảnh & Chọn Khung Giờ (`/rooms/[id]`)
```text
+----------------------------------------------------------------------------------+
| ← Quay lại danh sách phòng                                                       |
| +--------------------------------------------+ +-------------------------------+ |
| | [ ẢNH CHÍNH LỚN 16:9 — Có nút chuyển ảnh ]  | | TÓM TẮT ĐẶT PHÒNG (Sticky)    | |
| | [Thumb 1] [Thumb 2] [Thumb 3]              | | Phòng: Executive Tokyo        | |
| |                                            | | Ngày:  2026-11-29             | |
| | Executive Boardroom Tokyo                  | | Giờ:   13:00 - 15:00          | |
| | 📍 Chi nhánh Cầu Giấy • 650.000đ/giờ       | | Phụ thu cuối tuần: +15%       | |
| | Mô tả chi tiết & danh sách thiết bị...     | | Tổng tạm tính: 1.495.000đ     | |
| |--------------------------------------------| | [Giữ Chỗ 10 Phút & Thanh Toán]| |
| | CHỌN NGÀY & KHUNG GIỜ (Hôm nay / Mai / CN) | +-------------------------------+ |
| | [08:00-10:00] [10:00-12:00] [13:00-15:00*] |                                   |
| | [15:30-17:30] [18:00-20:00]                |                                   |
| | 📋 Chính sách hủy đa tầng BRD v1.4         |                                   |
| +--------------------------------------------+                                   |
+----------------------------------------------------------------------------------+
```

### Frame 04: Đồng Bộ Quản Lý Hình Ảnh Phòng Từ Web Admin (`/admin/rooms` → `frontend/web`)
```mermaid
flowchart LR
    AdminUI["Web Admin (/admin/rooms)\n- Xem ảnh thumbnail từng phòng\n- Đổi ảnh bằng Upload File ảnh\n  hoặc dán URL hình ảnh\n- Quản lý bộ ảnh Gallery (nhiều ảnh)"]
    AdminAPI["POST /api/admin/rooms/media\n(frontend/admin)"]
    SharedCatalog[("Shared Media Store\nfrontend/shared/room-media.json\n& public/images/rooms/*")]
    WebAPI["GET /api/rooms & /api/rooms/[id]\n(frontend/web)"]
    CustomerUI["Web Khách Hàng (/ & /rooms & /rooms/[id])\nTự động hiển thị ảnh mới nhất\nngay sau khi Admin bấm Lưu"]

    AdminUI -->|Upload / URL| AdminAPI
    AdminAPI -->|Ghi ảnh & metadata| SharedCatalog
    SharedCatalog -->|Đọc thời gian thực| WebAPI
    WebAPI -->|Render Gallery| CustomerUI
```

