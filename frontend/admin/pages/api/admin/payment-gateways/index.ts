import type { NextApiRequest, NextApiResponse } from 'next';
import fs from 'fs';
import path from 'path';

export interface PaymentGatewayConfig {
  code: 'MOMO' | 'VNPAY' | 'PREPAID_WALLET' | 'CASH_ON_ARRIVAL';
  name: string;
  provider: string;
  category: 'ONLINE_GATEWAY' | 'INTERNAL_WALLET' | 'OFFLINE_COUNTER';
  isEnabled: boolean;
  reasonCode: 'NORMAL' | 'PROVIDER_OUTAGE' | 'CONTRACT_EXPIRED' | 'MAINTENANCE' | 'MANUAL_DISABLED';
  maintenanceMessage: string;
  contractExpiresAt: string | null;
  updatedBy: string;
  updatedAt: string;
}

export interface PaymentGatewayAuditLog {
  id: string;
  gatewayCode: string;
  gatewayName: string;
  previousState: boolean;
  newState: boolean;
  reasonCode: string;
  note: string;
  actorName: string;
  timestamp: string;
}

interface SharedGatewayStore {
  gateways: PaymentGatewayConfig[];
  auditLogs: PaymentGatewayAuditLog[];
}

function resolveSharedFile(): string {
  const candidates = [
    path.resolve(process.cwd(), '../shared/payment-gateways.json'),
    path.resolve(process.cwd(), 'frontend/shared/payment-gateways.json'),
    path.resolve(__dirname, '../../../../shared/payment-gateways.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

const DEFAULT_REASON_MESSAGES: Record<string, string> = {
  PROVIDER_OUTAGE: 'Cổng thanh toán này đang gặp sự cố từ phía nhà cung cấp. Vui lòng chọn phương thức khác.',
  CONTRACT_EXPIRED: 'Cổng thanh toán này tạm ngưng phục vụ do hết thời hạn hợp đồng đối tác. Vui lòng chọn phương thức khác.',
  MAINTENANCE: 'Cổng thanh toán đang bảo trì kỹ thuật định kỳ. Vui lòng chọn phương thức khác.',
  MANUAL_DISABLED: 'Cổng thanh toán hiện đang tạm đóng theo quyết định vận hành.',
  NORMAL: '',
};

function readGatewayStore(): SharedGatewayStore {
  try {
    const file = resolveSharedFile();
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, 'utf8')) as SharedGatewayStore;
    }
  } catch {}
  return { gateways: [], auditLogs: [] };
}

function writeGatewayStore(data: SharedGatewayStore): void {
  const file = resolveSharedFile();
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

function resolveSystemAuditLogPath(): string {
  const sharedFile = resolveSharedFile();
  // sharedFile = <repo>/frontend/shared/payment-gateways.json -> <repo>/logs/payment-gateway-audit.log
  const repoRoot = path.resolve(path.dirname(sharedFile), '../..');
  return path.join(repoRoot, 'logs', 'payment-gateway-audit.log');
}

function appendSystemAuditLog(entry: PaymentGatewayAuditLog, ipAddress: string): string {
  const logPath = resolveSystemAuditLogPath();
  const dir = path.dirname(logPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const record = {
    level: 'AUDIT',
    module: 'PAYMENT_GATEWAY_KILL_SWITCH',
    ...entry,
    ipAddress,
  };
  fs.appendFileSync(logPath, JSON.stringify(record) + '\n', 'utf8');
  return logPath;
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    const store = readGatewayStore();
    return res.status(200).json({
      success: true,
      gateways: store.gateways,
      auditLogs: store.auditLogs,
    });
  }

  if (req.method === 'PATCH') {
    const {
      code,
      isEnabled,
      reasonCode,
      maintenanceMessage,
      contractExpiresAt,
      actorName,
    } = req.body || {};

    const cleanCode = String(code || '').trim().toUpperCase();
    const store = readGatewayStore();
    const idx = store.gateways.findIndex((g) => g.code === cleanCode);
    if (idx === -1) {
      return res.status(404).json({
        success: false,
        message: `Không tìm thấy cổng thanh toán [${cleanCode}].`,
      });
    }

    const target = store.gateways[idx];
    const nextEnabled = typeof isEnabled === 'boolean' ? isEnabled : target.isEnabled;
    const validReasons = ['NORMAL', 'PROVIDER_OUTAGE', 'CONTRACT_EXPIRED', 'MAINTENANCE', 'MANUAL_DISABLED'];
    const nextReason: PaymentGatewayConfig['reasonCode'] = nextEnabled
      ? 'NORMAL'
      : validReasons.includes(String(reasonCode)) && String(reasonCode) !== 'NORMAL'
      ? (String(reasonCode) as PaymentGatewayConfig['reasonCode'])
      : 'MANUAL_DISABLED';

    const nextMessage = nextEnabled
      ? ''
      : String(maintenanceMessage || '').trim() || DEFAULT_REASON_MESSAGES[nextReason];

    const actor = String(actorName || 'Quản trị viên hệ thống').trim();
    const nowIso = new Date().toISOString();

    const prevState = target.isEnabled;
    store.gateways[idx] = {
      ...target,
      isEnabled: nextEnabled,
      reasonCode: nextReason,
      maintenanceMessage: nextMessage,
      contractExpiresAt:
        contractExpiresAt !== undefined ? (contractExpiresAt || null) : target.contractExpiresAt,
      updatedBy: actor,
      updatedAt: nowIso,
    };

    const auditEntry: PaymentGatewayAuditLog = {
      id: `pg-audit-${Date.now()}`,
      gatewayCode: target.code,
      gatewayName: target.name,
      previousState: prevState,
      newState: nextEnabled,
      reasonCode: nextReason,
      note: nextEnabled
        ? `Mở lại cổng thanh toán ${target.name}`
        : `[${nextReason}] ${nextMessage}`,
      actorName: actor,
      timestamp: nowIso,
    };

    store.auditLogs.unshift(auditEntry);
    store.auditLogs = store.auditLogs.slice(0, 100);
    writeGatewayStore(store);

    const ipAddress =
      String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1');
    const systemLogFile = appendSystemAuditLog(auditEntry, ipAddress);

    return res.status(200).json({
      success: true,
      message: nextEnabled
        ? `🟢 Đã MỞ LẠI cổng thanh toán [${target.name}] và đồng bộ tức thì sang Site Khách hàng.`
        : `🔴 Đã TẠM ĐÓNG cổng thanh toán [${target.name}]. Hệ thống đã chặn mọi giao dịch mới qua cổng này.`,
      gateway: store.gateways[idx],
      gateways: store.gateways,
      auditLogs: store.auditLogs,
      persistence: {
        sharedConfig: resolveSharedFile(),
        systemAuditLog: systemLogFile,
      },
    });
  }

  return res.status(405).json({ success: false, message: 'Method not allowed' });
}
