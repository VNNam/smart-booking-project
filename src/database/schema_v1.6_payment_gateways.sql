-- ==============================================================================
-- DỰ ÁN: SMART MEETING ROOM BOOKING SYSTEM
-- DATABASE SCHEMA MIGRATION: v1.6 (Payment Gateway Kill-Switch & Audit Trail)
-- FILE: src/database/schema_v1.6_payment_gateways.sql
-- MÔ TẢ:
--   1. Bảng payment_gateway_configs: quản lý trạng thái đóng/mở cổng thanh toán,
--      lý do đóng, thông báo gửi khách hàng, ngày hết hạn hợp đồng đối tác.
--   2. Bảng payment_gateway_audit_logs: sổ nhật ký kiểm toán bất biến (append-only)
--      ghi vết toàn bộ lịch sử thay đổi trạng thái cổng.
--   3. Trigger prevent_gateway_audit_mutation: cấm UPDATE/DELETE trên bảng audit log.
--   4. Seed mặc định 4 cổng thanh toán (MOMO, VNPAY, PREPAID_WALLET, CASH_ON_ARRIVAL).
-- ==============================================================================

-- 1. KIỂU ENUM CHO DANH MỤC & LÝ DO ĐÓNG CỔNG
DO $$ BEGIN
    CREATE TYPE gateway_category_enum AS ENUM ('ONLINE_GATEWAY', 'INTERNAL_WALLET', 'OFFLINE_COUNTER');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE gateway_reason_enum AS ENUM (
        'NORMAL',
        'PROVIDER_OUTAGE',
        'CONTRACT_EXPIRED',
        'MAINTENANCE',
        'MANUAL_DISABLED'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. BẢNG CẤU HÌNH CỔNG THANH TOÁN (PAYMENT_GATEWAY_CONFIGS)
CREATE TABLE IF NOT EXISTS payment_gateway_configs (
    code VARCHAR(32) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    provider VARCHAR(120) NOT NULL,
    category gateway_category_enum NOT NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    reason_code gateway_reason_enum NOT NULL DEFAULT 'NORMAL',
    maintenance_message TEXT NOT NULL DEFAULT '',
    contract_expires_at DATE,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by_name VARCHAR(150) NOT NULL DEFAULT 'System Bootstrap',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pg_configs_enabled
    ON payment_gateway_configs (is_enabled, category);

-- 3. BẢNG NHẬT KÝ KIỂM TOÁN BẤT BIẾN (PAYMENT_GATEWAY_AUDIT_LOGS)
CREATE TABLE IF NOT EXISTS payment_gateway_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gateway_code VARCHAR(32) NOT NULL REFERENCES payment_gateway_configs(code) ON DELETE RESTRICT,
    gateway_name VARCHAR(120) NOT NULL,
    previous_state BOOLEAN NOT NULL,
    new_state BOOLEAN NOT NULL,
    reason_code gateway_reason_enum NOT NULL,
    note TEXT NOT NULL,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(150) NOT NULL,
    ip_address VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pg_audit_gateway_time
    ON payment_gateway_audit_logs (gateway_code, created_at DESC);

-- 4. TRIGGER BẢO VỆ AUDIT LOG BẤT BIẾN (APPEND-ONLY)
CREATE OR REPLACE FUNCTION prevent_gateway_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'payment_gateway_audit_logs là bảng nhật ký kiểm toán bất biến — nghiêm cấm UPDATE hoặc DELETE.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_pg_audit_mutation ON payment_gateway_audit_logs;
CREATE TRIGGER trg_prevent_pg_audit_mutation
    BEFORE UPDATE OR DELETE ON payment_gateway_audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_gateway_audit_mutation();

-- 5. SEED MẶC ĐỊNH 4 CỔNG THANH TOÁN HỆ THỐNG
INSERT INTO payment_gateway_configs (
    code, name, provider, category, is_enabled, reason_code, maintenance_message, contract_expires_at, updated_by_name
) VALUES
    ('MOMO', 'Ví MoMo (API v3)', 'M_Service (MoMo)', 'ONLINE_GATEWAY', TRUE, 'NORMAL', '', '2027-12-31', 'System Bootstrap'),
    ('VNPAY', 'VNPAY QR / ATM / Visa', 'VNPAY JSC', 'ONLINE_GATEWAY', TRUE, 'NORMAL', '', '2027-06-30', 'System Bootstrap'),
    ('PREPAID_WALLET', 'Ví Thành Viên Trả Trước', 'Smart Booking Internal Ledger', 'INTERNAL_WALLET', TRUE, 'NORMAL', '', NULL, 'System Bootstrap'),
    ('CASH_ON_ARRIVAL', 'Tiền Mặt Tại Quầy (Lễ tân)', 'Quầy Lễ Tân Nội Bộ', 'OFFLINE_COUNTER', TRUE, 'NORMAL', '', NULL, 'System Bootstrap')
ON CONFLICT (code) DO NOTHING;
