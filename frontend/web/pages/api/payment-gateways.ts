import type { NextApiRequest, NextApiResponse } from 'next';
import { getPaymentGateways } from '../../lib/paymentGateways';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const gateways = getPaymentGateways();

  return res.status(200).json({
    success: true,
    gateways,
  });
}
