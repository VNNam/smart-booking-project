import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore } from '../../../lib/serverStore';

/**
 * [SEC-01] Endpoint Mail Outbox Simulator chỉ phục vụ môi trường Dev/UAT.
 * Ở môi trường Production, tự động chặn 403 trừ khi bật tường minh ENABLE_UAT_OUTBOX=true.
 */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const runtimeEnv = process.env;
  const isProd = runtimeEnv['NODE_ENV'] === 'production';
  const allowUatOutbox = runtimeEnv['ENABLE_UAT_OUTBOX'] === 'true';

  if (isProd && !allowUatOutbox) {
    return res.status(403).json({
      success: false,
      code: 'OUTBOX_DISABLED_IN_PRODUCTION',
      message: 'Endpoint hộp thư thử nghiệm đã bị vô hiệu hóa ở môi trường Production.',
    });
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const emailFilter = String(req.query.email || '').trim().toLowerCase();
  const store = readStore();

  const emails = emailFilter
    ? store.mailOutbox.filter((m) => m.to.toLowerCase() === emailFilter)
    : store.mailOutbox;

  return res.status(200).json({
    success: true,
    data: emails.slice(0, 20),
  });
}
