import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore, writeStore, toSafeUser } from '../../../lib/serverStore';
import {
  extractBearerToken,
  verifySessionToken,
  isValidEmail,
  isValidVnPhone,
} from '../../../lib/security';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const token = extractBearerToken(req.headers.authorization);
  const payload = token ? verifySessionToken(token) : null;
  if (!payload) {
    return res.status(401).json({ success: false, message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
  }

  const store = readStore();
  const user = store.users.find((u) => u.id === payload.sub);
  if (!user) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
  }

  if (req.method === 'GET') {
    const userBookings = store.bookings
      .filter((b) => b.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const userWalletTxs = store.walletTxs
      .filter((t) => t.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return res.status(200).json({
      success: true,
      user: toSafeUser(user),
      bookings: userBookings,
      walletTxs: userWalletTxs,
    });
  }

  if (req.method === 'PUT') {
    const { fullName, email, phone } = req.body || {};
    const cleanName = String(fullName || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').trim().replace(/\s+/g, '');

    if (!cleanName || cleanName.length < 2) {
      return res.status(400).json({ success: false, message: 'Họ và tên phải có ít nhất 2 ký tự.' });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Địa chỉ email không đúng định dạng.' });
    }
    if (!isValidVnPhone(cleanPhone)) {
      return res.status(400).json({ success: false, message: 'Số điện thoại không đúng định dạng Việt Nam.' });
    }

    const conflict = store.users.find(
      (u) =>
        u.id !== user.id &&
        (u.email.toLowerCase() === cleanEmail || u.phone === cleanPhone)
    );
    if (conflict) {
      return res.status(409).json({
        success: false,
        message: 'Email hoặc Số điện thoại này đã được sử dụng bởi tài khoản khác.',
      });
    }

    user.fullName = cleanName;
    user.email = cleanEmail;
    user.phone = cleanPhone;
    user.updatedAt = new Date().toISOString();

    writeStore(store);

    return res.status(200).json({
      success: true,
      message: 'Cập nhật thông tin tài khoản thành công!',
      user: toSafeUser(user),
    });
  }

  return res.status(405).json({ success: false, message: 'Method not allowed' });
}

