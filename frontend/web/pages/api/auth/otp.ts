import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore, writeStore } from '../../../lib/serverStore';
import { generateOtp, isValidEmail, isValidVnPhone } from '../../../lib/security';
import { dispatchEmail } from '../../../lib/emailService';
import { enforceRateLimit } from '../../../lib/rateLimit';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  // [SEC-04] Chống spam OTP: tối đa 5 lần / 5 phút mỗi IP
  if (!enforceRateLimit(req, res, 'auth_otp', 5, 5 * 60 * 1000)) {
    return;
  }

  const { email, phone, fullName } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').trim().replace(/\s+/g, '');

  if (!isValidEmail(cleanEmail)) {
    return res.status(400).json({ success: false, message: 'Địa chỉ email không hợp lệ.' });
  }
  if (!isValidVnPhone(cleanPhone)) {
    return res.status(400).json({ success: false, message: 'Số điện thoại không đúng định dạng Việt Nam (10-11 chữ số).' });
  }

  const store = readStore();
  const duplicate = store.users.find(
    (u) => u.email.toLowerCase() === cleanEmail || u.phone === cleanPhone
  );
  if (duplicate) {
    return res.status(409).json({
      success: false,
      code: 'USER_ALREADY_EXISTS',
      message: 'Email hoặc Số điện thoại này đã được đăng ký trong hệ thống.',
    });
  }

  const otpCode = generateOtp();
  const ttlSeconds = 120;
  const expiresAt = Date.now() + ttlSeconds * 1000;

  store.otps = store.otps.filter((o) => o.email !== cleanEmail && o.phone !== cleanPhone);
  store.otps.push({
    target: cleanEmail,
    email: cleanEmail,
    phone: cleanPhone,
    otpCode,
    expiresAt,
  });

  const emailRecord = await dispatchEmail(
    {
      to: cleanEmail,
      subject: '[Smart Meeting Room] Mã xác thực OTP đăng ký tài khoản',
      text: `Xin chào ${fullName || 'Quý khách'}, mã OTP xác thực đăng ký của bạn là: ${otpCode}. Hiệu lực trong 2 phút.`,
      html: `<div style="font-family:sans-serif;padding:20px;background:#0f172a;color:#f8fafc;border-radius:12px;">
        <h2 style="color:#10b981;">Smart Meeting Room — Xác thực đăng ký</h2>
        <p>Xin chào <strong>${fullName || 'Quý khách'}</strong>,</p>
        <p>Mã xác thực OTP 6 chữ số của bạn là:</p>
        <div style="font-size:28px;font-weight:bold;letter-spacing:8px;color:#34d399;padding:12px 0;">${otpCode}</div>
        <p style="color:#94a3b8;font-size:12px;">Mã có hiệu lực trong vòng 2 phút. Không chia sẻ mã này cho bất kỳ ai.</p>
      </div>`,
      type: 'REGISTER_OTP',
      otpCode,
    },
    (entry) => {
      store.mailOutbox.unshift(entry);
      store.mailOutbox = store.mailOutbox.slice(0, 50);
    }
  );

  writeStore(store);

  const runtimeEnv = process.env;
  const allowPreview =
    runtimeEnv['NODE_ENV'] !== 'production' || runtimeEnv['ENABLE_UAT_OUTBOX'] === 'true';

  return res.status(200).json({
    success: true,
    message: `Mã OTP 6 chữ số đã được gửi tới ${cleanEmail} và ${cleanPhone}.`,
    expiresInSeconds: ttlSeconds,
    deliveryMode: emailRecord.deliveryMode,
    uatPreviewOtp:
      allowPreview && emailRecord.deliveryMode === 'UAT_OUTBOX_SIMULATOR' ? otpCode : undefined,
  });
}

