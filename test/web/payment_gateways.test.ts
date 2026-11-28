import fs from 'fs';
import path from 'path';
import {
  getPaymentGateways,
  getGatewayStatus,
  isGatewayEnabled,
  getGatewayBlockMessage,
  resolveSharedGatewayPath,
} from '../../frontend/web/lib/paymentGateways';
import adminGatewayHandler from '../../frontend/admin/pages/api/admin/payment-gateways/index';
import publicGatewayHandler from '../../frontend/web/pages/api/payment-gateways';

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

describe('Payment Gateway Kill-Switch (Admin <-> Customer Web Real-time Sync)', () => {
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

  test('1. Kho cấu hình mặc định có đủ 4 cổng thanh toán đang hoạt động', () => {
    const gateways = getPaymentGateways();
    const codes = gateways.map((g) => g.code);
    expect(codes).toEqual(
      expect.arrayContaining(['MOMO', 'VNPAY', 'PREPAID_WALLET', 'CASH_ON_ARRIVAL'])
    );
    expect(isGatewayEnabled('MOMO')).toBe(true);
    expect(isGatewayEnabled('VNPAY')).toBe(true);
    expect(isGatewayEnabled('PREPAID_WALLET')).toBe(true);
    expect(isGatewayEnabled('CASH_ON_ARRIVAL')).toBe(true);
  });

  test('2. API Admin GET trả về đầy đủ danh sách cổng và auditLogs', () => {
    const req: any = { method: 'GET' };
    const res = createMockRes();
    adminGatewayHandler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.gateways)).toBe(true);
    expect(res.body.gateways.length).toBe(4);
    expect(Array.isArray(res.body.auditLogs)).toBe(true);
  });

  test('3. API Admin PATCH trả 404 với mã cổng không tồn tại & tự điền thông báo mặc định khi hết hợp đồng', () => {
    const invalidRes = createMockRes();
    adminGatewayHandler(
      { method: 'PATCH', body: { code: 'UNKNOWN_PAY', isEnabled: false } } as any,
      invalidRes
    );
    expect(invalidRes.statusCode).toBe(404);

    const expiredRes = createMockRes();
    adminGatewayHandler(
      {
        method: 'PATCH',
        body: {
          code: 'VNPAY',
          isEnabled: false,
          reasonCode: 'CONTRACT_EXPIRED',
          maintenanceMessage: '',
          actorName: 'Admin Tester',
        },
      } as any,
      expiredRes
    );
    expect(expiredRes.statusCode).toBe(200);
    expect(isGatewayEnabled('VNPAY')).toBe(false);
    expect(getGatewayBlockMessage('VNPAY')).toContain('hết thời hạn hợp đồng');

    // Khôi phục lại VNPAY
    adminGatewayHandler(
      { method: 'PATCH', body: { code: 'VNPAY', isEnabled: true, actorName: 'Admin Tester' } } as any,
      createMockRes()
    );
    expect(isGatewayEnabled('VNPAY')).toBe(true);
  });

  test('4. Admin đóng cổng MOMO -> đồng bộ tức thì sang Web Khách hàng & ghi Audit Log', () => {
    const customMsg = 'Cổng MoMo đang bảo trì khẩn cấp do sự cố nhà cung cấp. Vui lòng chọn VNPAY.';
    const patchReq: any = {
      method: 'PATCH',
      body: {
        code: 'MOMO',
        isEnabled: false,
        reasonCode: 'PROVIDER_OUTAGE',
        maintenanceMessage: customMsg,
        actorName: 'Nguyễn Minh Quân (ADMIN)',
      },
    };
    const patchRes = createMockRes();
    adminGatewayHandler(patchReq, patchRes);

    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.body.success).toBe(true);
    expect(patchRes.body.gateway.isEnabled).toBe(false);
    expect(patchRes.body.auditLogs[0].gatewayCode).toBe('MOMO');
    expect(patchRes.body.auditLogs[0].previousState).toBe(true);
    expect(patchRes.body.auditLogs[0].newState).toBe(false);

    // Kiểm tra phía Customer Web đọc đồng bộ tức thì
    expect(isGatewayEnabled('MOMO')).toBe(false);
    expect(getGatewayStatus('MOMO')?.reasonCode).toBe('PROVIDER_OUTAGE');
    expect(getGatewayBlockMessage('MOMO')).toBe(customMsg);

    // Kiểm tra Public API /api/payment-gateways không rò rỉ auditLogs
    const pubReq: any = { method: 'GET' };
    const pubRes = createMockRes();
    publicGatewayHandler(pubReq, pubRes);
    expect(pubRes.statusCode).toBe(200);
    expect(pubRes.body.auditLogs).toBeUndefined();
    const momoPublic = pubRes.body.gateways.find((g: any) => g.code === 'MOMO');
    expect(momoPublic.isEnabled).toBe(false);
    expect(momoPublic.maintenanceMessage).toBe(customMsg);
  });

  test('5. Admin mở lại cổng MOMO -> khôi phục trạng thái hoạt động bình thường', () => {
    const reopenReq: any = {
      method: 'PATCH',
      body: {
        code: 'MOMO',
        isEnabled: true,
        reasonCode: 'NORMAL',
        maintenanceMessage: '',
        actorName: 'Nguyễn Minh Quân (ADMIN)',
      },
    };
    const reopenRes = createMockRes();
    adminGatewayHandler(reopenReq, reopenRes);

    expect(reopenRes.statusCode).toBe(200);
    expect(isGatewayEnabled('MOMO')).toBe(true);
    expect(reopenRes.body.auditLogs[0].previousState).toBe(false);
    expect(reopenRes.body.auditLogs[0].newState).toBe(true);
  });
});
