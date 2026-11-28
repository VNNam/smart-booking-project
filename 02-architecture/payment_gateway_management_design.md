# TÀI LIỆU THIẾT KẾ & KẾ HOẠCH TRIỂN KHAI: QUẢN LÝ ĐÓNG / MỞ CỔNG THANH TOÁN (PAYMENT GATEWAY KILL-SWITCH)

- **Ngày lập:** 28/11/2026
- **Điều phối:** PM Agent
- **Hội đồng chuyên gia tham gia:** PM Agent, BA Agent, System Architect Agent, Security & Compliance Agent, Frontend Lead Agent, QA Lead Agent.

---

## 1. BIÊN BẢN THẢO LUẬN ĐA AGENT & PHÂN CÔNG CÔNG VIỆC

| Agent | Phân tích chuyên môn & Quyết định thiết kế | Hạng mục phụ trách |
| :--- | :--- | :--- |
| **PM Agent** | Chốt phạm vi quản lý 4 kênh thanh toán (`MOMO`, `VNPAY`, `PREPAID_WALLET`, `CASH_ON_ARRIVAL`), bảo đảm đóng cổng chỉ chặn giao dịch mới, không ảnh hưởng đơn đã xác nhận hay đối soát kế toán. | Lập kế hoạch, phân công, nghiệm thu tổng thể & cập nhật checkpoint. |
| **BA Agent** | Bắt buộc chọn **Lý do đóng cổng** (`PROVIDER_OUTAGE` — Sự cố nhà cung cấp, `CONTRACT_EXPIRED` — Hết hạn hợp đồng, `MAINTENANCE` — Bảo trì kỹ thuật, `MANUAL_DISABLED` — Tạm ngưng chủ động) và nhập **Thông báo hiển thị cho khách hàng**. | Quy tắc nghiệp vụ, nội dung thông báo thân thiện trên Checkout & Nạp ví. |
| **System Architect** | Lưu cấu hình tại kho chia sẻ `frontend/shared/payment-gateways.json` (và chuẩn bị sẵn SQL Schema `payment_gateway_configs` + `payment_gateway_audit_logs` cho PostgreSQL) giúp Admin (`:3000`) và Web Khách hàng (`:3001`) đồng bộ tức thì theo thời gian thực. | Shared Store, API Admin `/api/admin/payment-gateways`, API Public `/api/payment-gateways`. |
| **Security Agent** | **Zero-Trust Enforcement:** Không chỉ ẩn/disable trên UI mà **BẮT BUỘC kiểm tra phía Server** tại `POST /api/bookings` và `POST /api/account/wallet` (trả `HTTP 503 GATEWAY_DISABLED`). Trang quản trị giới hạn nghiêm ngặt quyền **`ADMIN`** (`withAuth(..., ['ADMIN'])`) và ghi **Audit Log** bất biến cho mọi lần bật/tắt. | Phân quyền RBAC, Server-side Guard 503, Audit Trail. |
| **Frontend Lead** | Xây dựng trang `/admin/payment-gateways` (Dashboard trạng thái, Modal xác nhận đóng cổng có lý do, Bảng lịch sử Audit Log) + cập nhật Checkout & Nạp ví trên `frontend/web` tự động khóa cổng đóng và chuyển sang cổng còn mở. | `AdminHeader.tsx`, `payment-gateways.tsx`, `checkout.tsx`, `account.tsx`. |
| **QA Lead** | Viết Unit Test kiểm chứng đóng/mở cổng, chặn giao dịch trên cổng đóng và ghi nhận Audit Log; kiểm chứng build Production cả 2 site. | `test/web/payment_gateways.test.ts` & Build Verification. |

---

## 2. KIẾN TRÚC LUỒNG ĐÓNG / MỞ CỔNG THANH TOÁN

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Quản Trị Viên (ADMIN)
    participant AdminUI as Web Admin (/admin/payment-gateways)
    participant AdminAPI as PATCH /api/admin/payment-gateways
    participant Store as Shared Store (payment-gateways.json)
    participant WebAPI as Web Khách Hàng API (/api/bookings, /api/account/wallet)
    actor Customer as Khách Hàng (/checkout, /account)

    Admin->>AdminUI: Chọn Tắt cổng MOMO (Lý do: Sự cố nhà cung cấp)
    AdminUI->>AdminAPI: PATCH { code: "MOMO", isEnabled: false, reasonCode, maintenanceMessage }
    AdminAPI->>Store: Cập nhật trạng thái MOMO = false + Ghi Audit Log
    AdminAPI-->>AdminUI: 200 OK (Trạng thái mới + Audit Log)

    Note over Customer,WebAPI: Đồng bộ tức thì sang Site Khách Hàng
    Customer->>WebAPI: GET /api/payment-gateways
    WebAPI->>Store: Đọc trạng thái thời gian thực
    WebAPI-->>Customer: MOMO: isEnabled=false ("Nhà cung cấp MoMo đang gặp sự cố...")
    Customer->>Customer: UI tự động khóa nút MoMo & chuyển sang VNPAY / Ví

    alt Client cũ cố tình gửi request thanh toán bằng MOMO
        Customer->>WebAPI: POST /api/bookings { paymentMethod: "MOMO" }
        WebAPI->>Store: Kiểm tra isGatewayEnabled("MOMO") -> FALSE
        WebAPI-->>Customer: 503 Service Unavailable (GATEWAY_DISABLED)
    end
```

---

## 3. CHUẨN HÓA SCHEMA DATABASE (SẴN SÀNG POSTGRESQL PRODUCTION)

```sql
CREATE TABLE IF NOT EXISTS payment_gateway_configs (
    code VARCHAR(32) PRIMARY KEY,            -- MOMO, VNPAY, PREPAID_WALLET, CASH_ON_ARRIVAL
    name VARCHAR(120) NOT NULL,
    provider VARCHAR(120) NOT NULL,
    category VARCHAR(32) NOT NULL,           -- ONLINE_GATEWAY | INTERNAL_WALLET | OFFLINE_COUNTER
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    reason_code VARCHAR(32) NOT NULL DEFAULT 'NORMAL',
    maintenance_message TEXT DEFAULT '',
    contract_expires_at DATE NULL,
    updated_by VARCHAR(120) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_gateway_audit_logs (
    id UUID PRIMARY KEY,
    gateway_code VARCHAR(32) NOT NULL REFERENCES payment_gateway_configs(code),
    previous_state BOOLEAN NOT NULL,
    new_state BOOLEAN NOT NULL,
    reason_code VARCHAR(32) NOT NULL,
    note TEXT NOT NULL,
    actor_name VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
