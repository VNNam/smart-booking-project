import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore, writeStore } from '../../../lib/serverStore';
import { generateResetToken, isValidEmail } from '../../../lib/security';
import { dispatchEmail } from '../../../lib/emailService';
import { enforceRateLimit } from '../../../lib/rateLimit';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  // [SEC-04] Chống Email Bombing: tối đa 5 yêu cầu / 5 phút mỗi IP
  if (!enforceRateLimit(req, res, 'auth_forgot', 5, 5 * 60 * 1000)) {
    return;
  }

  const { email } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (!isValidEmail(cleanEmail)) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập địa chỉ email hợp lệ.' });
  }

  const store = readStore();
  const user = store.users.find((u) => u.email.toLowerCase() === cleanEmail);

  // Chống User Enumeration Attack: luôn trả về 200 với thông báo trung lập
  if (!user) {
    return res.status(200).json({
      success: true,
      message:
        'Nếu địa chỉ email tồn tại trong hệ thống, liên kết kèm token đặt lại mật khẩu đã được gửi đến hộp thư của bạn (hiệu lực 15 phút).',
    });
  }

  const resetToken = generateResetToken();
  const ttlMinutes = 15;
  const expiresAt = Date.now() + ttlMinutes * 60 * 1000;

  // Vô hiệu hóa token cũ chưa dùng của cùng email
  store.resetTokens = store.resetTokens.filter((t) => t.email !== cleanEmail);
  store.resetTokens.push({
    token: resetToken,
    email: cleanEmail,
    userId: user.id,
    expiresAt,
    used: false,
    createdAt: new Date().toISOString(),
  });

  const proto = (req.headers['x-forwarded-proto'] as string) || 'http';
  const host = req.headers.host || 'localhost:3001';
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || `${proto}://${host}`;
  const resetLink = `${baseUrl}/reset-password?token=${resetToken}&email=${encodeURIComponent(cleanEmail)}`;

  const emailRecord = await dispatchEmail(
    {
      to: cleanEmail,
      subject: '[Smart Meeting Room] Yêu cầu đặt lại mật khẩu (Token bảo mật)',
      text: `Xin chào ${user.fullName},\n\nBạn vừa yêu cầu đặt lại mật khẩu tài khoản Smart Meeting Room.\nMã token: ${resetToken}\nĐường dẫn đặt lại mật khẩu (hiệu lực 15 phút): ${resetLink}\n\nNếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.`,
      html: `<div style="font-family:sans-serif;padding:24px;background:#0f172a;color:#f8fafc;border-radius:16px;max-width:560px;">
        <h2 style="color:#10b981;margin-top:0;">Smart Meeting Room — Khôi phục mật khẩu</h2>
        <p>Xin chào <strong>${user.fullName}</strong>,</p>
        <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản <strong>${cleanEmail}</strong>.</p>
        <p style="margin:20px 0;">
          <a href="${resetLink}" style="background:#10b981;color:#020617;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:bold;display:inline-block;">
            Đặt lại mật khẩu ngay
          </a>
        </p>
        <p style="font-size:12px;color:#94a3b8;">Hoặc sao chép mã Token bảo mật dưới đây (hiệu lực 15 phút, chỉ sử dụng 1 lần):</p>
        <div style="background:#1e293b;padding:12px;border-radius:8px;font-family:monospace;font-size:12px;word-break:break-all;color:#38bdf8;">${resetToken}</div>
        <p style="font-size:11px;color:#64748b;margin-top:16px;">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.</p>
      </div>`,
      type: 'PASSWORD_RESET',
      resetToken,
      resetLink,
    },
    (entry) => {
      store.mailOutbox.unshift(entry);
      store.mailOutbox = store.mailOutbox.slice(0, 50);
    }
  );

  writeStore(store);

  return res.status(200).json({
    success: true,
    message:
      'Nếu địa chỉ email tồn tại trong hệ thống, liên kết kèm token đặt lại mật khẩu đã được gửi đến hộp thư của bạn (hiệu lực 15 phút).',
    deliveryMode: emailRecord.deliveryMode,
  });
}

