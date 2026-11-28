import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore, toSafeUser } from '../../../lib/serverStore';
import { verifyPassword, signSessionToken } from '../../../lib/security';
import { enforceRateLimit } from '../../../lib/rateLimit';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  // [SEC-04] Chống Brute-force đăng nhập: tối đa 10 lần / 5 phút mỗi IP
  if (!enforceRateLimit(req, res, 'auth_login', 10, 5 * 60 * 1000)) {
    return;
  }

  const { identifier, password } = req.body || {};
  const cleanId = String(identifier || '').trim();
  const cleanPass = String(password || '');

  if (!cleanId || !cleanPass) {
    return res.status(400).json({
      success: false,
      message: 'Vui lòng nhập đầy đủ Email/Số điện thoại và Mật khẩu.',
    });
  }

  const store = readStore();
  const user = store.users.find(
    (u) => u.email.toLowerCase() === cleanId.toLowerCase() || u.phone === cleanId
  );

  if (!user || !verifyPassword(cleanPass, user.passwordHash)) {
    return res.status(401).json({
      success: false,
      code: 'INVALID_CREDENTIALS',
      message: 'Email/Số điện thoại hoặc mật khẩu không chính xác.',
    });
  }

  if (!user.isActive) {
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_LOCKED',
      message: 'Tài khoản của bạn đang tạm khóa. Vui lòng liên hệ bộ phận hỗ trợ.',
    });
  }

  const accessToken = signSessionToken({
    sub: user.id,
    email: user.email,
    phone: user.phone,
    role: user.role,
  });

  return res.status(200).json({
    success: true,
    message: 'Đăng nhập thành công!',
    accessToken,
    tokenType: 'Bearer',
    expiresIn: 8 * 3600,
    user: toSafeUser(user),
  });
}

