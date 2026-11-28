/**
 * ==============================================================================
 * DỰ ÁN: SMART MEETING ROOM BOOKING SYSTEM
 * MODULE: Payment Gateway Kill-Switch Service (PostgreSQL + Redis + Audit Trail)
 * FILE: src/services/PaymentGatewayService.ts
 * MÔ TẢ:
 *   - Quản lý trạng thái Đóng/Mở các cổng thanh toán tích hợp trong PostgreSQL
 *     (bảng payment_gateway_configs & payment_gateway_audit_logs).
 *   - Cache nhanh trên Redis (key: payment_gateways:config, TTL 60s) và vô hiệu hóa
 *     tức thì (DEL) ngay khi Admin thao tác Đóng/Mở.
 *   - Ghi Transactional Outbox event (PAYMENT_GATEWAY_STATUS_CHANGED) đồng bộ trong
 *     cùng DB Transaction với Audit Log.
 *   - Cung cấp guard assertGatewayEnabled(code) ném GatewayDisabledError (HTTP 503).
 * ==============================================================================
 */

import { Pool, PoolClient } from 'pg';
import Redis from 'ioredis';
import { BusinessError, GatewayDisabledError } from '../errors/BusinessErrors';

export type GatewayCode = 'MOMO' | 'VNPAY' | 'PREPAID_WALLET' | 'CASH_ON_ARRIVAL';
export type GatewayReasonCode =
    | 'NORMAL'
    | 'PROVIDER_OUTAGE'
    | 'CONTRACT_EXPIRED'
    | 'MAINTENANCE'
    | 'MANUAL_DISABLED';

export interface PaymentGatewayRecord {
    code: GatewayCode;
    name: string;
    provider: string;
    category: 'ONLINE_GATEWAY' | 'INTERNAL_WALLET' | 'OFFLINE_COUNTER';
    isEnabled: boolean;
    reasonCode: GatewayReasonCode;
    maintenanceMessage: string;
    contractExpiresAt: string | null;
    updatedBy: string | null;
    updatedByName: string;
    updatedAt: string;
}

export interface PaymentGatewayAuditRecord {
    id: string;
    gatewayCode: string;
    gatewayName: string;
    previousState: boolean;
    newState: boolean;
    reasonCode: GatewayReasonCode;
    note: string;
    actorId: string | null;
    actorName: string;
    ipAddress: string | null;
    createdAt: string;
}

export interface ToggleGatewayDto {
    code: string;
    isEnabled: boolean;
    reasonCode?: GatewayReasonCode;
    maintenanceMessage?: string;
    contractExpiresAt?: string | null;
    actorId?: string | null;
    actorName: string;
    ipAddress?: string | null;
}

const DEFAULT_REASON_MESSAGES: Record<GatewayReasonCode, string> = {
    PROVIDER_OUTAGE: 'Cổng thanh toán này đang gặp sự cố từ phía nhà cung cấp. Vui lòng chọn phương thức khác.',
    CONTRACT_EXPIRED: 'Cổng thanh toán này tạm ngưng phục vụ do hết thời hạn hợp đồng đối tác. Vui lòng chọn phương thức khác.',
    MAINTENANCE: 'Cổng thanh toán đang bảo trì kỹ thuật định kỳ. Vui lòng chọn phương thức khác.',
    MANUAL_DISABLED: 'Cổng thanh toán hiện đang tạm đóng theo quyết định vận hành.',
    NORMAL: '',
};

const REDIS_CACHE_KEY = 'payment_gateways:config';
const REDIS_CACHE_TTL_SEC = 60;

export class PaymentGatewayService {
    constructor(
        private readonly dbPool: Pool,
        private readonly redisClient?: Redis | null
    ) {}

    private mapConfigRow(row: any): PaymentGatewayRecord {
        return {
            code: row.code,
            name: row.name,
            provider: row.provider,
            category: row.category,
            isEnabled: Boolean(row.is_enabled),
            reasonCode: row.reason_code || 'NORMAL',
            maintenanceMessage: row.maintenance_message || '',
            contractExpiresAt: row.contract_expires_at
                ? String(row.contract_expires_at).slice(0, 10)
                : null,
            updatedBy: row.updated_by || null,
            updatedByName: row.updated_by_name || 'System',
            updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
        };
    }

    private mapAuditRow(row: any): PaymentGatewayAuditRecord {
        return {
            id: row.id,
            gatewayCode: row.gateway_code,
            gatewayName: row.gateway_name,
            previousState: Boolean(row.previous_state),
            newState: Boolean(row.new_state),
            reasonCode: row.reason_code,
            note: row.note,
            actorId: row.actor_id || null,
            actorName: row.actor_name,
            ipAddress: row.ip_address || null,
            createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
        };
    }

    /**
     * Lấy danh sách toàn bộ cấu hình cổng thanh toán (ưu tiên Redis cache 60s)
     */
    async listGateways(bypassCache = false): Promise<PaymentGatewayRecord[]> {
        if (!bypassCache && this.redisClient) {
            try {
                const cached = await this.redisClient.get(REDIS_CACHE_KEY);
                if (cached) {
                    return JSON.parse(cached) as PaymentGatewayRecord[];
                }
            } catch {
                // Bỏ qua lỗi cache, fallback truy vấn PostgreSQL
            }
        }

        const res = await this.dbPool.query(
            `SELECT code, name, provider, category, is_enabled, reason_code,
                    maintenance_message, contract_expires_at, updated_by, updated_by_name, updated_at
             FROM payment_gateway_configs
             ORDER BY code ASC;`
        );
        const list = res.rows.map((r) => this.mapConfigRow(r));

        if (this.redisClient) {
            try {
                await this.redisClient.set(REDIS_CACHE_KEY, JSON.stringify(list), 'EX', REDIS_CACHE_TTL_SEC);
            } catch {
                // Non-fatal
            }
        }
        return list;
    }

    /**
     * Lấy thông tin trạng thái của 1 cổng thanh toán cụ thể
     */
    async getGateway(code: string): Promise<PaymentGatewayRecord | null> {
        const cleanCode = String(code || '').trim().toUpperCase();
        const all = await this.listGateways();
        return all.find((g) => g.code === cleanCode) || null;
    }

    /**
     * Guard tầng Backend: kiểm tra cổng có đang mở không.
     * Nếu cổng đang đóng -> ném GatewayDisabledError (HTTP 503).
     */
    async assertGatewayEnabled(code: string): Promise<void> {
        const cleanCode = String(code || '').trim().toUpperCase();
        const gw = await this.getGateway(cleanCode);
        if (gw && !gw.isEnabled) {
            const msg =
                gw.maintenanceMessage && gw.maintenanceMessage.trim().length > 0
                    ? gw.maintenanceMessage.trim()
                    : `Cổng thanh toán ${gw.name} hiện đang tạm ngưng hoạt động. Vui lòng chọn phương thức khác.`;
            throw new GatewayDisabledError(cleanCode, msg);
        }
    }

    /**
     * Lấy danh sách nhật ký kiểm toán bất biến (Audit Trail)
     */
    async listAuditLogs(limit = 50): Promise<PaymentGatewayAuditRecord[]> {
        const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
        const res = await this.dbPool.query(
            `SELECT id, gateway_code, gateway_name, previous_state, new_state,
                    reason_code, note, actor_id, actor_name, ip_address, created_at
             FROM payment_gateway_audit_logs
             ORDER BY created_at DESC
             LIMIT $1;`,
            [safeLimit]
        );
        return res.rows.map((r) => this.mapAuditRow(r));
    }

    /**
     * Đóng / Mở cổng thanh toán trong 1 Database Transaction nguyên tử:
     *   1. Lock dòng payment_gateway_configs (FOR UPDATE)
     *   2. UPDATE trạng thái mới + lý do + thông báo + hạn hợp đồng
     *   3. INSERT bản ghi bất biến vào payment_gateway_audit_logs
     *   4. INSERT sự kiện đồng bộ vào outbox_events
     *   5. COMMIT & xóa Redis cache ngay lập tức
     */
    async toggleGateway(dto: ToggleGatewayDto): Promise<{
        gateway: PaymentGatewayRecord;
        auditLog: PaymentGatewayAuditRecord;
    }> {
        const cleanCode = String(dto.code || '').trim().toUpperCase();
        const client: PoolClient = await this.dbPool.connect();

        try {
            await client.query('BEGIN');

            const currentRes = await client.query(
                `SELECT code, name, provider, category, is_enabled, reason_code,
                        maintenance_message, contract_expires_at, updated_by, updated_by_name, updated_at
                 FROM payment_gateway_configs
                 WHERE code = $1
                 FOR UPDATE;`,
                [cleanCode]
            );

            if (currentRes.rows.length === 0) {
                throw new BusinessError('GATEWAY_NOT_FOUND', `Không tìm thấy cổng thanh toán [${cleanCode}].`, 404);
            }

            const target = this.mapConfigRow(currentRes.rows[0]);
            const nextEnabled = Boolean(dto.isEnabled);
            const validReasons: GatewayReasonCode[] = [
                'NORMAL',
                'PROVIDER_OUTAGE',
                'CONTRACT_EXPIRED',
                'MAINTENANCE',
                'MANUAL_DISABLED',
            ];
            const nextReason: GatewayReasonCode = nextEnabled
                ? 'NORMAL'
                : dto.reasonCode && validReasons.includes(dto.reasonCode) && dto.reasonCode !== 'NORMAL'
                ? dto.reasonCode
                : 'MANUAL_DISABLED';

            const nextMessage = nextEnabled
                ? ''
                : String(dto.maintenanceMessage || '').trim() || DEFAULT_REASON_MESSAGES[nextReason];

            const nextContract =
                dto.contractExpiresAt !== undefined ? dto.contractExpiresAt || null : target.contractExpiresAt;

            const actorName = String(dto.actorName || 'Quản trị viên hệ thống').trim();
            const actorId = dto.actorId || null;

            const updatedRes = await client.query(
                `UPDATE payment_gateway_configs
                 SET is_enabled = $1,
                     reason_code = $2,
                     maintenance_message = $3,
                     contract_expires_at = $4,
                     updated_by = $5,
                     updated_by_name = $6,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE code = $7
                 RETURNING code, name, provider, category, is_enabled, reason_code,
                           maintenance_message, contract_expires_at, updated_by, updated_by_name, updated_at;`,
                [nextEnabled, nextReason, nextMessage, nextContract, actorId, actorName, cleanCode]
            );

            const note = nextEnabled
                ? `Mở lại cổng thanh toán ${target.name}`
                : `[${nextReason}] ${nextMessage}`;

            const auditRes = await client.query(
                `INSERT INTO payment_gateway_audit_logs (
                    gateway_code, gateway_name, previous_state, new_state,
                    reason_code, note, actor_id, actor_name, ip_address
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                RETURNING id, gateway_code, gateway_name, previous_state, new_state,
                          reason_code, note, actor_id, actor_name, ip_address, created_at;`,
                [
                    target.code,
                    target.name,
                    target.isEnabled,
                    nextEnabled,
                    nextReason,
                    note,
                    actorId,
                    actorName,
                    dto.ipAddress || null,
                ]
            );

            await client.query(
                `INSERT INTO outbox_events (aggregate_type, aggregate_id, event_type, payload, status)
                 VALUES ('PAYMENT_GATEWAY', $1, 'PAYMENT_GATEWAY_STATUS_CHANGED', $2, 'PENDING');`,
                [
                    target.code,
                    JSON.stringify({
                        gatewayCode: target.code,
                        previousState: target.isEnabled,
                        newState: nextEnabled,
                        reasonCode: nextReason,
                        maintenanceMessage: nextMessage,
                        actorName,
                    }),
                ]
            );

            await client.query('COMMIT');

            // Vô hiệu hóa Redis cache tức thì để mọi node đồng bộ ngay
            if (this.redisClient) {
                try {
                    await this.redisClient.del(REDIS_CACHE_KEY);
                } catch {
                    // Non-fatal
                }
            }

            return {
                gateway: this.mapConfigRow(updatedRes.rows[0]),
                auditLog: this.mapAuditRow(auditRes.rows[0]),
            };
        } catch (err) {
            await client.query('ROLLBACK').catch(() => {});
            throw err;
        } finally {
            client.release();
        }
    }
}
