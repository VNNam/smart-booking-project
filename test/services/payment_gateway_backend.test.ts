import fs from 'fs';
import path from 'path';
import { PaymentGatewayService } from '../../src/services/PaymentGatewayService';
import { BookingService } from '../../src/services/BookingService';
import { GatewayDisabledError } from '../../src/errors/BusinessErrors';
import adminGatewayHandler from '../../frontend/admin/pages/api/admin/payment-gateways/index';
import cashBookingHandler from '../../frontend/admin/pages/api/v1/bookings';
import { resolveSharedGatewayPath } from '../../frontend/web/lib/paymentGateways';

function createMockRes() {
  const res: any = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: null as any,
    setHeader(key: string, val: string) {
      this.headers[key] = val;
      return this;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: any) {
      this.body = data;
      return this;
    },
  };
  return res;
}

describe('QA Audit — Payment Gateway Backend DB Transaction, BookingService Guard & System Audit Log', () => {
  const sharedFilePath = resolveSharedGatewayPath();
  let originalSnapshot = '';

  beforeAll(() => {
    originalSnapshot = fs.readFileSync(sharedFilePath, 'utf-8');
  });

  afterAll(() => {
    if (originalSnapshot) {
      fs.writeFileSync(sharedFilePath, originalSnapshot, 'utf-8');
    }
  });

  test('1. PaymentGatewayService ghi PostgreSQL Transaction (config + audit_logs + outbox) & xóa Redis cache', async () => {
    const executedSql: string[] = [];
    const mockClient = {
      query: jest.fn(async (sql: string) => {
        executedSql.push(sql.trim());
        if (sql.includes('SELECT code, name') && sql.includes('FOR UPDATE')) {
          return {
            rows: [
              {
                code: 'MOMO',
                name: 'Ví MoMo (API v3)',
                provider: 'M_Service (MoMo)',
                category: 'ONLINE_GATEWAY',
                is_enabled: true,
                reason_code: 'NORMAL',
                maintenance_message: '',
                contract_expires_at: '2027-12-31',
                updated_by: null,
                updated_by_name: 'System Bootstrap',
                updated_at: new Date().toISOString(),
              },
            ],
          };
        }
        if (sql.includes('UPDATE payment_gateway_configs')) {
          return {
            rows: [
              {
                code: 'MOMO',
                name: 'Ví MoMo (API v3)',
                provider: 'M_Service (MoMo)',
                category: 'ONLINE_GATEWAY',
                is_enabled: false,
                reason_code: 'PROVIDER_OUTAGE',
                maintenance_message: 'MoMo đang bảo trì từ nhà cung cấp.',
                contract_expires_at: '2027-12-31',
                updated_by: 'admin-uuid-01',
                updated_by_name: 'Admin QA',
                updated_at: new Date().toISOString(),
              },
            ],
          };
        }
        if (sql.includes('INSERT INTO payment_gateway_audit_logs')) {
          return {
            rows: [
              {
                id: 'audit-uuid-001',
                gateway_code: 'MOMO',
                gateway_name: 'Ví MoMo (API v3)',
                previous_state: true,
                new_state: false,
                reason_code: 'PROVIDER_OUTAGE',
                note: '[PROVIDER_OUTAGE] MoMo đang bảo trì từ nhà cung cấp.',
                actor_id: 'admin-uuid-01',
                actor_name: 'Admin QA',
                ip_address: '10.0.0.15',
                created_at: new Date().toISOString(),
              },
            ],
          };
        }
        return { rows: [] };
      }),
      release: jest.fn(),
    };

    const mockPool: any = {
      connect: jest.fn(async () => mockClient),
      query: jest.fn(),
    };
    const mockRedis: any = {
      get: jest.fn(async () => null),
      set: jest.fn(async () => 'OK'),
      del: jest.fn(async () => 1),
    };

    const service = new PaymentGatewayService(mockPool, mockRedis);
    const result = await service.toggleGateway({
      code: 'MOMO',
      isEnabled: false,
      reasonCode: 'PROVIDER_OUTAGE',
      maintenanceMessage: 'MoMo đang bảo trì từ nhà cung cấp.',
      actorId: 'admin-uuid-01',
      actorName: 'Admin QA',
      ipAddress: '10.0.0.15',
    });

    expect(result.gateway.isEnabled).toBe(false);
    expect(result.auditLog.previousState).toBe(true);
    expect(result.auditLog.newState).toBe(false);
    expect(executedSql[0]).toBe('BEGIN');
    expect(executedSql.some((q) => q.includes('UPDATE payment_gateway_configs'))).toBe(true);
    expect(executedSql.some((q) => q.includes('INSERT INTO payment_gateway_audit_logs'))).toBe(true);
    expect(executedSql.some((q) => q.includes('INSERT INTO outbox_events'))).toBe(true);
    expect(executedSql[executedSql.length - 1]).toBe('COMMIT');
    expect(mockRedis.del).toHaveBeenCalledWith('payment_gateways:config');
    expect(mockClient.release).toHaveBeenCalled();
  });

  test('2. BookingService.createBooking() chặn bằng GatewayDisabledError (HTTP 503) khi cổng đóng', async () => {
    const mockClient = { query: jest.fn(), release: jest.fn() };
    const mockPool: any = {
      connect: jest.fn(async () => mockClient),
      query: jest.fn(async () => ({
        rows: [
          {
            code: 'MOMO',
            name: 'Ví MoMo (API v3)',
            provider: 'M_Service',
            category: 'ONLINE_GATEWAY',
            is_enabled: false,
            reason_code: 'CONTRACT_EXPIRED',
            maintenance_message: 'Hết hợp đồng đối tác MoMo.',
            contract_expires_at: '2026-01-01',
            updated_by: null,
            updated_by_name: 'Admin',
            updated_at: new Date().toISOString(),
          },
        ],
      })),
    };
    const mockRedis: any = {
      get: jest.fn(async () => null),
      set: jest.fn(async () => 'OK'),
      del: jest.fn(async () => 1),
    };

    const pgService = new PaymentGatewayService(mockPool, mockRedis);
    const bookingService = new BookingService(mockPool, mockRedis, undefined, undefined, pgService);

    await expect(
      bookingService.createBooking(
        {
          roomId: 'r0000000-0000-0000-0000-000000000001',
          slotId: 's0000000-0000-0000-0000-000000000001',
          paymentMethod: 'ONLINE_GATEWAY',
          gatewayProvider: 'MOMO',
        },
        { id: 'user-1', role: 'CUSTOMER' },
        'idem-qa-001'
      )
    ).rejects.toMatchObject({
      name: 'BusinessError',
      code: 'GATEWAY_DISABLED',
      statusCode: 503,
      message: 'Hết hợp đồng đối tác MoMo.',
    });

    // Chặn trước khi chạm vào bảng slots hoặc Redis lock!
    expect(mockClient.query).not.toHaveBeenCalled();
  });

  test('3. API Thu tiền mặt tại quầy (/api/v1/bookings) chặn 503 khi Admin đóng CASH_ON_ARRIVAL & ghi System Audit Log', async () => {
    const patchRes = createMockRes();
    adminGatewayHandler(
      {
        method: 'PATCH',
        headers: { 'x-forwarded-for': '192.168.1.99' },
        body: {
          code: 'CASH_ON_ARRIVAL',
          isEnabled: false,
          reasonCode: 'MAINTENANCE',
          maintenanceMessage: 'Đang kiểm kê két tiền mặt cuối ngày, tạm ngưng thu tiền mặt.',
          actorName: 'QA Auditor',
        },
      } as any,
      patchRes
    );

    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.body.persistence?.systemAuditLog).toBeTruthy();

    // Kiểm tra file system audit log thực tế đã được ghi xuống đĩa
    const logPath = patchRes.body.persistence.systemAuditLog;
    expect(fs.existsSync(logPath)).toBe(true);
    const lines = fs.readFileSync(logPath, 'utf-8').trim().split('\n');
    const lastEntry = JSON.parse(lines[lines.length - 1]);
    expect(lastEntry.level).toBe('AUDIT');
    expect(lastEntry.gatewayCode).toBe('CASH_ON_ARRIVAL');
    expect(lastEntry.newState).toBe(false);
    expect(lastEntry.ipAddress).toBe('192.168.1.99');

    // Gọi API thu tiền mặt tại quầy -> phải bị chặn HTTP 503 GATEWAY_DISABLED
    const cashRes = createMockRes();
    await cashBookingHandler(
      {
        method: 'POST',
        body: {
          roomId: 'r0000000-0000-0000-0000-000000000001',
          paymentMethod: 'CASH_ON_ARRIVAL',
          customerName: 'Khách QA',
          customerPhone: '0909123456',
        },
      } as any,
      cashRes
    );

    expect(cashRes.statusCode).toBe(503);
    expect(cashRes.body.code).toBe('GATEWAY_DISABLED');
    expect(cashRes.body.gateway).toBe('CASH_ON_ARRIVAL');
    expect(cashRes.body.message).toContain('kiểm kê két tiền mặt');
  });
});
