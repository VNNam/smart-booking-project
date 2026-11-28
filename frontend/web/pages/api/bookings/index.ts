import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore, writeStore, toSafeUser, CustomerBookingRecord } from '../../../lib/serverStore';
import { extractBearerToken, verifySessionToken } from '../../../lib/security';
import { STANDARD_TIME_SLOTS, calculateBookingPrice } from '../../../lib/bookingRules';
import { dispatchEmail } from '../../../lib/emailService';
import { getGatewayStatus, getGatewayBlockMessage } from '../../../lib/paymentGateways';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const token = extractBearerToken(req.headers.authorization);
  const payload = token ? verifySessionToken(token) : null;
  if (!payload) {
    return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để thực hiện chức năng này.' });
  }

  const store = readStore();
  const user = store.users.find((u) => u.id === payload.sub);
  if (!user) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
  }

  if (req.method === 'GET') {
    const list = store.bookings
      .filter((b) => b.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return res.status(200).json({ success: true, data: list });
  }

  if (req.method === 'POST') {
    const idempotencyKey = String(req.headers['idempotency-key'] || '').trim();
    if (idempotencyKey) {
      const existingIdem = store.bookings.find(
        (b) => b.userId === user.id && b.idempotencyKey === idempotencyKey
      );
      if (existingIdem) {
        return res.status(200).json({
          success: true,
          idempotentReplay: true,
          booking: existingIdem,
          user: toSafeUser(user),
        });
      }
    }

    const { roomId, slotId, bookingDate, paymentMethod } = req.body || {};
    const room = store.rooms.find((r) => r.id === roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy phòng họp.' });
    }

    const slot = STANDARD_TIME_SLOTS.find((s) => s.id === slotId);
    if (!slot) {
      return res.status(400).json({ success: false, message: 'Khung giờ không hợp lệ.' });
    }

    const dateStr = String(bookingDate || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return res.status(400).json({ success: false, message: 'Ngày đặt phòng không đúng định dạng YYYY-MM-DD.' });
    }

    // Kiểm tra khung giờ đã bị đặt chưa
    const conflict = store.bookings.find(
      (b) =>
        b.roomId === room.id &&
        b.bookingDate === dateStr &&
        b.slotId === slot.id &&
        b.status === 'CONFIRMED'
    );
    if (conflict) {
      return res.status(409).json({
        success: false,
        code: 'SLOT_ALREADY_BOOKED',
        message: 'Khung giờ này vừa được đặt bởi người khác. Vui lòng chọn khung giờ khác.',
      });
    }

    // Chuyển giờ VN (+07:00) sang ISO UTC
    const startIso = new Date(`${dateStr}T${slot.startTime}:00+07:00`).toISOString();
    const endIso = new Date(`${dateStr}T${slot.endTime}:00+07:00`).toISOString();

    if (new Date(startIso).getTime() <= Date.now()) {
      return res.status(409).json({
        success: false,
        code: 'SLOT_IN_PAST',
        message: 'Khung giờ đã bắt đầu hoặc đã trôi qua. Không thể đặt phòng.',
      });
    }

    const pricing = calculateBookingPrice(room.hourlyRate, slot.durationHours, dateStr);
    const method: 'PREPAID_WALLET' | 'VNPAY' | 'MOMO' =
      paymentMethod === 'VNPAY' || paymentMethod === 'MOMO' ? paymentMethod : 'PREPAID_WALLET';

    // Server-side Kill-Switch Guard: chặn tuyệt đối nếu cổng thanh toán đang bị Admin đóng
    const gatewayStatus = getGatewayStatus(method);
    if (gatewayStatus && !gatewayStatus.isEnabled) {
      return res.status(503).json({
        success: false,
        code: 'GATEWAY_DISABLED',
        gateway: method,
        message: getGatewayBlockMessage(method),
      });
    }

    if (method === 'PREPAID_WALLET') {
      if (user.walletBalance < pricing.totalAmount) {
        return res.status(400).json({
          success: false,
          code: 'INSUFFICIENT_WALLET_BALANCE',
          message: 'Số dư ví thành viên không đủ để thanh toán. Vui lòng nạp thêm hoặc chọn VNPAY/MoMo.',
        });
      }
      user.walletBalance -= pricing.totalAmount;
      user.updatedAt = new Date().toISOString();
    }

    const randCode = Math.floor(1000 + Math.random() * 9000);
    const bookingCode = `BKG-${dateStr.replace(/-/g, '').slice(0, 6)}-${randCode}`;
    const bookingId = `bkg-${Date.now()}`;
    const qrCodeToken = `QR-AUTH-SECURE-${randCode}-${bookingId.slice(-4).toUpperCase()}`;

    const newBooking: CustomerBookingRecord = {
      id: bookingId,
      bookingCode,
      userId: user.id,
      roomId: room.id,
      roomName: room.name,
      branchName: room.branchName,
      bookingDate: dateStr,
      slotId: slot.id,
      startTime: startIso,
      endTime: endIso,
      durationHours: slot.durationHours,
      totalAmount: pricing.totalAmount,
      paymentMethod: method,
      status: 'CONFIRMED',
      qrCodeToken,
      idempotencyKey: idempotencyKey || undefined,
      createdAt: new Date().toISOString(),
    };

    store.bookings.unshift(newBooking);

    if (method === 'PREPAID_WALLET') {
      store.walletTxs.unshift({
        id: `wtx-${Date.now()}`,
        userId: user.id,
        type: 'PAYMENT',
        amount: -pricing.totalAmount,
        balanceAfter: user.walletBalance,
        description: `Thanh toán đặt phòng ${room.name} (${bookingCode})`,
        createdAt: new Date().toISOString(),
      });
    }

    await dispatchEmail(
      {
        to: user.email,
        subject: `[Smart Meeting Room] Xác nhận đặt phòng thành công ${bookingCode}`,
        text: `Đơn đặt phòng ${bookingCode} tại ${room.name} ngày ${dateStr} (${slot.startTime}-${slot.endTime}) đã được xác nhận. Mã QR Check-in: ${qrCodeToken}`,
        html: `<div style="font-family:sans-serif;padding:20px;background:#0f172a;color:#f8fafc;border-radius:12px;">
          <h2 style="color:#10b981;">Đặt Phòng Thành Công — ${bookingCode}</h2>
          <p>Phòng họp: <strong>${room.name}</strong> (${room.branchName})</p>
          <p>Thời gian: <strong>${dateStr} • ${slot.startTime} - ${slot.endTime}</strong></p>
          <p>Tổng thanh toán: <strong>${new Intl.NumberFormat('vi-VN').format(pricing.totalAmount)}đ</strong> (${method})</p>
          <p>Mã QR Check-in: <code style="color:#38bdf8;">${qrCodeToken}</code></p>
        </div>`,
        type: 'BOOKING_CONFIRMATION',
      },
      (entry) => {
        store.mailOutbox.unshift(entry);
        store.mailOutbox = store.mailOutbox.slice(0, 50);
      }
    );

    writeStore(store);

    return res.status(201).json({
      success: true,
      message: 'Đặt phòng và thanh toán thành công!',
      booking: newBooking,
      user: toSafeUser(user),
    });
  }

  return res.status(405).json({ success: false, message: 'Method not allowed' });
}

