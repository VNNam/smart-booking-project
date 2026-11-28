import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore, writeStore, toSafeUser } from '../../../../lib/serverStore';
import { extractBearerToken, verifySessionToken } from '../../../../lib/security';
import { calculateCancellationRefund } from '../../../../lib/bookingRules';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const token = extractBearerToken(req.headers.authorization);
  const payload = token ? verifySessionToken(token) : null;
  if (!payload) {
    return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập lại.' });
  }

  const bookingId = String(req.query.id || '');
  const reason = String(req.body?.reason || '').trim();
  if (!reason || reason.length < 3) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập lý do hủy phòng họp.' });
  }

  const store = readStore();
  const user = store.users.find((u) => u.id === payload.sub);
  if (!user) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
  }

  const booking = store.bookings.find((b) => b.id === bookingId && b.userId === user.id);
  if (!booking) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy đơn đặt phòng.' });
  }

  if (booking.status !== 'CONFIRMED') {
    return res.status(400).json({
      success: false,
      message: 'Chỉ có thể hủy các đơn đặt phòng đang ở trạng thái Đã xác nhận (CONFIRMED).',
    });
  }

  const calc = calculateCancellationRefund(
    booking.totalAmount,
    booking.startTime,
    user.monthlyCancelCount
  );

  booking.status = 'CANCELLED';
  booking.cancelReason = reason;
  booking.refundAmount = calc.refundAmount;
  booking.penaltyFee = calc.penaltyFee;
  booking.cancelledAt = new Date().toISOString();

  user.monthlyCancelCount += 1;
  if (calc.refundAmount > 0) {
    user.walletBalance += calc.refundAmount;
    store.walletTxs.unshift({
      id: `wtx-${Date.now()}`,
      userId: user.id,
      type: 'REFUND',
      amount: calc.refundAmount,
      balanceAfter: user.walletBalance,
      description: `Hoàn tiền ${calc.refundPct}% hủy đơn ${booking.bookingCode}`,
      createdAt: new Date().toISOString(),
    });
  }
  user.updatedAt = new Date().toISOString();

  writeStore(store);

  return res.status(200).json({
    success: true,
    message: `Hủy đơn ${booking.bookingCode} thành công. Đã hoàn ${new Intl.NumberFormat('vi-VN').format(calc.refundAmount)}đ vào ví thành viên.`,
    booking,
    calculation: calc,
    user: toSafeUser(user),
  });
}

