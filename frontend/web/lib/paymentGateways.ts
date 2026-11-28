import fs from 'fs';
import path from 'path';

export interface PublicPaymentGateway {
  code: 'MOMO' | 'VNPAY' | 'PREPAID_WALLET' | 'CASH_ON_ARRIVAL';
  name: string;
  provider: string;
  category: 'ONLINE_GATEWAY' | 'INTERNAL_WALLET' | 'OFFLINE_COUNTER';
  isEnabled: boolean;
  reasonCode: string;
  maintenanceMessage: string;
  contractExpiresAt: string | null;
  updatedAt: string;
}

interface SharedGatewayStore {
  gateways: PublicPaymentGateway[];
}

const DEFAULT_GATEWAYS: PublicPaymentGateway[] = [
  {
    code: 'MOMO',
    name: 'Ví MoMo (API v3)',
    provider: 'M_Service (MoMo)',
    category: 'ONLINE_GATEWAY',
    isEnabled: true,
    reasonCode: 'NORMAL',
    maintenanceMessage: '',
    contractExpiresAt: '2027-12-31',
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'VNPAY',
    name: 'VNPAY QR / ATM / Visa',
    provider: 'VNPAY JSC',
    category: 'ONLINE_GATEWAY',
    isEnabled: true,
    reasonCode: 'NORMAL',
    maintenanceMessage: '',
    contractExpiresAt: '2027-06-30',
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'PREPAID_WALLET',
    name: 'Ví Thành Viên Trả Trước',
    provider: 'Smart Booking Internal Ledger',
    category: 'INTERNAL_WALLET',
    isEnabled: true,
    reasonCode: 'NORMAL',
    maintenanceMessage: '',
    contractExpiresAt: null,
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'CASH_ON_ARRIVAL',
    name: 'Tiền Mặt Tại Quầy (Lễ tân)',
    provider: 'Quầy Lễ Tân Nội Bộ',
    category: 'OFFLINE_COUNTER',
    isEnabled: true,
    reasonCode: 'NORMAL',
    maintenanceMessage: '',
    contractExpiresAt: null,
    updatedAt: new Date().toISOString(),
  },
];

export function resolveSharedGatewayPath(): string {
  const candidates = [
    path.resolve(process.cwd(), '../shared/payment-gateways.json'),
    path.resolve(process.cwd(), 'frontend/shared/payment-gateways.json'),
    path.resolve(__dirname, '../../shared/payment-gateways.json'),
    path.resolve(__dirname, '../../../shared/payment-gateways.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return p;
    }
  }
  return candidates[0];
}

export function getPaymentGateways(): PublicPaymentGateway[] {
  try {
    const filePath = resolveSharedGatewayPath();
    if (!fs.existsSync(filePath)) {
      return DEFAULT_GATEWAYS;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as SharedGatewayStore;
    if (!Array.isArray(parsed.gateways)) {
      return DEFAULT_GATEWAYS;
    }
    return parsed.gateways.map((g) => ({
      code: g.code,
      name: g.name,
      provider: g.provider,
      category: g.category,
      isEnabled: Boolean(g.isEnabled),
      reasonCode: g.reasonCode || 'NORMAL',
      maintenanceMessage: g.maintenanceMessage || '',
      contractExpiresAt: g.contractExpiresAt ?? null,
      updatedAt: g.updatedAt || new Date().toISOString(),
    }));
  } catch {
    return DEFAULT_GATEWAYS;
  }
}

export function getGatewayStatus(code: string): PublicPaymentGateway | undefined {
  const normalized = String(code || '').trim().toUpperCase();
  return getPaymentGateways().find((g) => g.code === normalized);
}

export function isGatewayEnabled(code: string): boolean {
  const gw = getGatewayStatus(code);
  return gw ? gw.isEnabled : false;
}

export function getGatewayBlockMessage(code: string): string {
  const gw = getGatewayStatus(code);
  if (gw && gw.maintenanceMessage && gw.maintenanceMessage.trim().length > 0) {
    return gw.maintenanceMessage.trim();
  }
  const label = gw ? gw.name : code;
  return `Cổng thanh toán ${label} hiện đang tạm ngưng hoạt động để bảo trì hoặc cập nhật dịch vụ. Vui lòng chọn phương thức thanh toán khác.`;
}
