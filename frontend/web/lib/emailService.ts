/**
 * ==============================================================================
 * DỰ ÁN: SMART MEETING ROOM BOOKING SYSTEM — CUSTOMER WEB APP
 * FILE: frontend/web/lib/emailService.ts
 * MÔ TẢ: Dịch vụ gửi Email (Quên mật khẩu gửi Reset Token, OTP đăng ký, Xác nhận đơn).
 *        - Khi cấu hình SMTP_HOST/SMTP_USER/SMTP_PASS: gửi thật qua giao thức SMTP (STARTTLS/TLS).
 *        - Khi chưa cấu hình SMTP (Dev/UAT): ghi vào Mail Outbox Simulator để kiểm thử toàn trình.
 * ==============================================================================
 */

import net from 'net';
import tls from 'tls';

export interface OutboxEmailRecord {
  id: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  type: 'PASSWORD_RESET' | 'REGISTER_OTP' | 'BOOKING_CONFIRMATION';
  resetToken?: string;
  resetLink?: string;
  otpCode?: string;
  deliveryMode: 'SMTP' | 'UAT_OUTBOX_SIMULATOR';
  sentAt: string;
}

interface SendEmailParams {
  to: string;
  subject: string;
  text: string;
  html: string;
  type: OutboxEmailRecord['type'];
  resetToken?: string;
  resetLink?: string;
  otpCode?: string;
}

async function sendViaRawSmtp(params: SendEmailParams): Promise<boolean> {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || '587');
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user || 'no-reply@smartbooking.vn';
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  if (!host || !user || !pass) {
    return false;
  }

  return new Promise((resolve, reject) => {
    const connectOpts = { host, port };
    const socket: net.Socket | tls.TLSSocket = secure
      ? tls.connect(connectOpts)
      : net.createConnection(connectOpts);

    socket.setTimeout(8000);
    let step = 0;

    const b64User = Buffer.from(user).toString('base64');
    const b64Pass = Buffer.from(pass).toString('base64');
    const mailBody = [
      `From: ${from}`,
      `To: ${params.to}`,
      `Subject: =?UTF-8?B?${Buffer.from(params.subject).toString('base64')}?=`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      '',
      params.html,
      '.',
    ].join('\r\n');

    const commands = [
      `EHLO smartbooking.vn`,
      `AUTH LOGIN`,
      b64User,
      b64Pass,
      `MAIL FROM:<${user}>`,
      `RCPT TO:<${params.to}>`,
      `DATA`,
      mailBody,
      `QUIT`,
    ];

    socket.on('data', (chunk) => {
      const resp = chunk.toString('utf8');
      if (resp.startsWith('4') || resp.startsWith('5')) {
        socket.destroy();
        reject(new Error(`SMTP Error: ${resp.trim()}`));
        return;
      }
      if (step < commands.length) {
        socket.write(`${commands[step]}\r\n`);
        step += 1;
      } else {
        socket.end();
        resolve(true);
      }
    });

    socket.on('timeout', () => {
      socket.destroy();
      reject(new Error('SMTP connection timeout'));
    });

    socket.on('error', (err) => {
      reject(err);
    });
  });
}

export async function dispatchEmail(
  params: SendEmailParams,
  recordOutbox: (entry: OutboxEmailRecord) => void
): Promise<OutboxEmailRecord> {
  let deliveryMode: 'SMTP' | 'UAT_OUTBOX_SIMULATOR' = 'UAT_OUTBOX_SIMULATOR';

  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const sent = await sendViaRawSmtp(params);
      if (sent) {
        deliveryMode = 'SMTP';
      }
    } catch (err) {
      console.warn('[EmailService] SMTP gửi thất bại, chuyển sang lưu Outbox Simulator:', err);
      deliveryMode = 'UAT_OUTBOX_SIMULATOR';
    }
  }

  const record: OutboxEmailRecord = {
    id: `mail-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
    type: params.type,
    resetToken: params.resetToken,
    resetLink: params.resetLink,
    otpCode: params.otpCode,
    deliveryMode,
    sentAt: new Date().toISOString(),
  };

  recordOutbox(record);
  return record;
}

