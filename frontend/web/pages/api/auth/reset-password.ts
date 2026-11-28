import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore, writeStore } from '../../../lib/serverStore';
import { hashPassword } from '../../../lib/security';
import { enforceRateLimit } from '../../../lib/rateLimit';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  // [SEC-04] Chống dò token đặt lại mật khẩu: tối đa 5 lần / 5 phút mỗi IP
  if (!enforceRateLimit(req, res, 'auth_reset', 5, 5 * 60 * 1000)) {
    return;
  }

  const { email, token, newPassword } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanToken = String(token || '').trim();
  const cleanNewPass = String(newPassword || '');

  if (!cleanEmail || !cleanToken) {
    return res.status(400).json({
      success: false,
      code: 'MISSING_FIELDS',
      message: 'Vui lòng cung cấp đầy đủ Email và Mã Token đặt lại mật khẩu.',
    });
  }

  if (cleanNewPass.length < 6) {
    return res.status(400).json({
      success: false,
      code: 'WEAK_PASSWORD',
      message: 'Mật khẩu mới phải có tối thiểu 6 ký tự.',
    });
  }

  const store = readStore();
  const tokenRec = store.resetTokens.find(
    (t) => t.token === cleanToken && t.email.toLowerCase() === cleanEmail
  );

  if (!tokenRec || tokenRec.used || tokenRec.expiresAt < Date.now()) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_OR_EXPIRED_TOKEN',
      message: 'Mã token đặt lại mật khẩu không hợp lệ, đã được sử dụng hoặc đã hết hạn (quá 15 phút).',
    });
  }

  const user = store.users.find((u) => u.id === tokenRec.userId);
  if (!user) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
  }

  user.passwordHash = hashPassword(cleanNewPass);
  user.updatedAt = new Date().toISOString();
  tokenRec.used = true;

  writeStore(store);

  return res.status(200).json({
    success: true,
    message: 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập ngay bằng mật khẩu mới.',
  });
}

