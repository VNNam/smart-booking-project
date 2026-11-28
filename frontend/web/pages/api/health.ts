import type { NextApiRequest, NextApiResponse } from 'next';

export default function handler(_req: NextApiRequest, res: NextApiResponse) {
  return res.status(200).json({
    status: 'ok',
    service: 'smart-booking-web',
    env: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
}

