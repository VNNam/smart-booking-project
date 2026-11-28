import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore, writeStore, toSafeUser, CustomerUserRecord } from '../../../lib/serverStore';
import { hashPassword, signSessionToken, isValidEmail, isValidVnPhone } from '../../../lib/security';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const { fullName, email, phone, password, otpCode } = req.body || {};
  const cleanName = String(fullName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').trim().replace(/\s+/g, '');
  const cleanPass = String(password || '');
  const cleanOtp = String(otpCode || '').trim();

  if (!cleanName || cleanName.length < 2) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập họ và tên hợp lệ.' });
  }
  if (!isValidEmail(cleanEmail)) {
    return res.status(400).json({ success: false, message: 'Địa chỉ email không hợp lệ.' });
  }
  if (!isValidVnPhone(cleanPhone)) {
    return res.status(400).json({ success: false, message: 'Số điện thoại không hợp lệ.' });
  }
  if (cleanPass.length < 6) {
    return res.status(400).json({ success: false, message: 'Mật khẩu phải có tối thiểu 6 ký tự.' });
  }

  const store = readStore();

  const existing = store.users.find(
    (u) => u.email.toLowerCase() === cleanEmail || u.phone === cleanPhone
  );
  if (existing) {
    return res.status(409).json({
      success: false,
      code: 'USER_ALREADY_EXISTS',
      message: 'Email hoặc Số điện thoại đã được đăng ký trong hệ thống.',
    });
  }

  const otpRecord = store.otps.find(
    (o) => o.email === cleanEmail && o.phone === cleanPhone
  );
  if (!otpRecord || otpRecord.expiresAt < Date.now()) {
    return res.status(400).json({
      success: false,
      code: 'OTP_EXPIRED',
      message: 'Mã OTP đã hết hạn hoặc chưa được yêu cầu. Vui lòng gửi lại mã mới.',
    });
  }
  if (otpRecord.otpCode !== cleanOtp) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_OTP',
      message: 'Mã xác thực OTP không chính xác.',
    });
  }

  // Xóa OTP sau khi dùng (one-time use)
  store.otps = store.otps.filter((o) => o !== otpRecord);

  const nowIso = new Date().toISOString();
  const newUser: CustomerUserRecord = {
    id: `usr-${Date.now()}`,
    fullName: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    passwordHash: hashPassword(cleanPass),
    role: 'CUSTOMER',
    tierLabel: 'THÀNH VIÊN TIÊU CHUẨN',
    walletBalance: 0,
    monthlyCancelCount: 0,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.users.push(newUser);
  writeStore(store);

  const accessToken = signSessionToken({
    sub: newUser.id,
    email: newUser.email,
    phone: newUser.phone,
    role: newUser.role,
  });

  return res.status(201).json({
    success: true,
    message: 'Đăng ký tài khoản thành công! Ví thành viên trả trước của bạn đã sẵn sàng.',
    accessToken,
    user: toSafeUser(newUser),
  });
}

