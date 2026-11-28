import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore, writeStore, toSafeUser } from '../../../lib/serverStore';
import { extractBearerToken, verifySessionToken } from '../../../lib/security';
import { getGatewayStatus, getGatewayBlockMessage } from '../../../lib/paymentGateways';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const token = extractBearerToken(req.headers.authorization);
  const payload = token ? verifySessionToken(token) : null;
  if (!payload) {
    return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập lại.' });
  }

  const amount = Number(req.body?.amount || 0);
  const provider = String(req.body?.provider || 'MOMO').toUpperCase();

  // Server-side Kill-Switch Guard: kiểm tra Ví nội bộ & Cổng nạp tiền
  const walletGw = getGatewayStatus('PREPAID_WALLET');
  if (walletGw && !walletGw.isEnabled) {
    return res.status(503).json({
      success: false,
      code: 'GATEWAY_DISABLED',
      gateway: 'PREPAID_WALLET',
      message: getGatewayBlockMessage('PREPAID_WALLET'),
    });
  }

  const providerGw = getGatewayStatus(provider);
  if (!providerGw || !providerGw.isEnabled) {
    return res.status(503).json({
      success: false,
      code: 'GATEWAY_DISABLED',
      gateway: provider,
      message: getGatewayBlockMessage(provider),
    });
  }

  if (!Number.isFinite(amount) || amount < 50000 || amount > 50000000) {
    return res.status(400).json({
      success: false,
      message: 'Số tiền nạp phải từ 50.000đ đến 50.000.000đ.',
    });
  }

  const store = readStore();
  const user = store.users.find((u) => u.id === payload.sub);
  if (!user) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
  }

  user.walletBalance += amount;
  user.updatedAt = new Date().toISOString();

  const tx = {
    id: `wtx-${Date.now()}`,
    userId: user.id,
    type: 'TOPUP' as const,
    amount,
    balanceAfter: user.walletBalance,
    description: `Nạp tiền vào ví qua cổng ${provider}`,
    createdAt: new Date().toISOString(),
  };

  store.walletTxs.unshift(tx);
  writeStore(store);

  return res.status(200).json({
    success: true,
    message: `Nạp thành công ${new Intl.NumberFormat('vi-VN').format(amount)}đ vào ví thành viên!`,
    user: toSafeUser(user),
    transaction: tx,
  });
}

