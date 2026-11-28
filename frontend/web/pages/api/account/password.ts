import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore, writeStore } from '../../../lib/serverStore';
import {
  extractBearerToken,
  verifySessionToken,
  verifyPassword,
  hashPassword,
} from '../../../lib/security';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const token = extractBearerToken(req.headers.authorization);
  const payload = token ? verifySessionToken(token) : null;
  if (!payload) {
    return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập lại.' });
  }

  const { currentPassword, newPassword } = req.body || {};
  const cleanCurrent = String(currentPassword || '');
  const cleanNew = String(newPassword || '');

  if (cleanNew.length < 6) {
    return res.status(400).json({ success: false, message: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' });
  }

  const store = readStore();
  const user = store.users.find((u) => u.id === payload.sub);
  if (!user) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
  }

  if (!verifyPassword(cleanCurrent, user.passwordHash)) {
    return res.status(400).json({ success: false, message: 'Mật khẩu hiện tại không chính xác.' });
  }

  user.passwordHash = hashPassword(cleanNew);
  user.updatedAt = new Date().toISOString();
  writeStore(store);

  return res.status(200).json({
    success: true,
    message: 'Đổi mật khẩu thành công!',
  });
}

