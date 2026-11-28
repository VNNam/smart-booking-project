import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore } from '../../../lib/serverStore';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const store = readStore();
  const q = String(req.query.q || '').trim().toLowerCase();
  const minCapacity = Number(req.query.minCapacity || 0);
  const projector = req.query.projector === 'true';
  const videoConf = req.query.videoConf === 'true';

  const rooms = store.rooms.filter((room) => {
    const matchQ =
      !q ||
      room.name.toLowerCase().includes(q) ||
      room.branchName.toLowerCase().includes(q);
    const matchCap = !minCapacity || room.capacity >= minCapacity;
    const matchProj = !projector || room.amenities.projector;
    const matchVideo = !videoConf || room.amenities.videoConf;
    return matchQ && matchCap && matchProj && matchVideo;
  });

  return res.status(200).json({ success: true, data: rooms });
}

