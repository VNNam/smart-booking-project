import type { NextApiRequest, NextApiResponse } from 'next';
import fs from 'fs';
import path from 'path';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '8mb',
    },
  },
};

const SHARED_MEDIA_FILE = path.resolve(process.cwd(), '../shared/room-media.json');
const ADMIN_IMG_DIR = path.resolve(process.cwd(), 'public/images/rooms');
const WEB_IMG_DIR = path.resolve(process.cwd(), '../web/public/images/rooms');

interface RoomMediaEntry {
  roomName: string;
  imageUrl: string;
  gallery: string[];
  description?: string;
  updatedAt: string;
}

function readMediaMap(): Record<string, RoomMediaEntry> {
  try {
    if (!fs.existsSync(SHARED_MEDIA_FILE)) return {};
    return JSON.parse(fs.readFileSync(SHARED_MEDIA_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function writeMediaMap(map: Record<string, RoomMediaEntry>): void {
  const dir = path.dirname(SHARED_MEDIA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(SHARED_MEDIA_FILE, JSON.stringify(map, null, 2), 'utf8');
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    return res.status(200).json({ success: true, data: readMediaMap() });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  try {
    const { roomId, roomName, imageUrl, gallery, description, uploadBase64, uploadFileName } = req.body || {};
    if (!roomId && !roomName) {
      return res.status(400).json({ success: false, message: 'Thiếu roomId hoặc roomName.' });
    }

    let resolvedImageUrl = String(imageUrl || '').trim();

    // Nếu Admin tải file ảnh lên trực tiếp (Data URL base64), lưu song song sang cả Admin & Web Khách hàng
    if (typeof uploadBase64 === 'string' && uploadBase64.startsWith('data:image/')) {
      const match = uploadBase64.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
      if (!match) {
        return res.status(400).json({ success: false, message: 'Định dạng ảnh không hợp lệ (chỉ hỗ trợ PNG/JPG/WEBP).' });
      }
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buf = Buffer.from(match[2], 'base64');
      const safeSlug = String(uploadFileName || roomName || 'room')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32);
      const fileName = `${safeSlug}-${Date.now()}.${ext}`;

      if (!fs.existsSync(ADMIN_IMG_DIR)) fs.mkdirSync(ADMIN_IMG_DIR, { recursive: true });
      if (!fs.existsSync(WEB_IMG_DIR)) fs.mkdirSync(WEB_IMG_DIR, { recursive: true });

      fs.writeFileSync(path.join(ADMIN_IMG_DIR, fileName), buf);
      fs.writeFileSync(path.join(WEB_IMG_DIR, fileName), buf);
      resolvedImageUrl = `/images/rooms/${fileName}`;
    }

    const cleanGallery: string[] = Array.isArray(gallery)
      ? gallery.map((g: unknown) => String(g || '').trim()).filter(Boolean)
      : [];
    if (resolvedImageUrl && !cleanGallery.includes(resolvedImageUrl)) {
      cleanGallery.unshift(resolvedImageUrl);
    }

    const map = readMediaMap();
    const key = String(roomId || roomName);
    const entry: RoomMediaEntry = {
      roomName: String(roomName || key),
      imageUrl: resolvedImageUrl || cleanGallery[0] || '/images/rooms/room-alpha.jpg',
      gallery: cleanGallery.length > 0 ? cleanGallery : [resolvedImageUrl || '/images/rooms/room-alpha.jpg'],
      description: typeof description === 'string' && description.trim() ? description.trim() : undefined,
      updatedAt: new Date().toISOString(),
    };

    map[key] = entry;
    writeMediaMap(map);

    return res.status(200).json({
      success: true,
      message: 'Đã cập nhật và đồng bộ hình ảnh phòng họp sang Site Khách hàng!',
      data: entry,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi lưu hình ảnh phòng.';
    return res.status(500).json({ success: false, message: msg });
  }
}

