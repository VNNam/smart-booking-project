/**
 * ==============================================================================
 * DỰ ÁN: SMART MEETING ROOM BOOKING SYSTEM — CUSTOMER WEB APP
 * FILE: frontend/web/lib/serverStore.ts
 * MÔ TẢ: Lớp lưu trữ bền vững phía Server (JSON File Store) cho toàn bộ
 *        tài khoản khách hàng, OTP, Reset Token email, Ví tiền, Phòng họp & Đơn đặt phòng.
 * ==============================================================================
 */

import fs from 'fs';
import path from 'path';
import { hashPassword } from './security';
import { OutboxEmailRecord } from './emailService';

export interface CustomerUserRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: 'CUSTOMER' | 'MEMBER';
  tierLabel: string;
  walletBalance: number;
  monthlyCancelCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SafeCustomerUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'CUSTOMER' | 'MEMBER';
  tierLabel: string;
  walletBalance: number;
  monthlyCancelCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface RoomRecord {
  id: string;
  name: string;
  branchName: string;
  roomType: 'STANDARD' | 'EXECUTIVE' | 'BOARDROOM';
  capacity: number;
  hourlyRate: number;
  description: string;
  imageUrl: string;
  gallery: string[];
  amenities: {
    projector: boolean;
    whiteboard: boolean;
    videoConf: boolean;
  };
  currentStatus: 'AVAILABLE' | 'LOCKED_PENDING_ONLINE' | 'BOOKED';
  lockRemainingSeconds?: number;
}

export interface CustomerBookingRecord {
  id: string;
  bookingCode: string;
  userId: string;
  roomId: string;
  roomName: string;
  branchName: string;
  bookingDate: string; // YYYY-MM-DD
  slotId: string;
  startTime: string; // ISO
  endTime: string;   // ISO
  durationHours: number;
  totalAmount: number;
  paymentMethod: 'PREPAID_WALLET' | 'VNPAY' | 'MOMO';
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED_REFUNDED';
  qrCodeToken: string;
  cancelReason?: string;
  refundAmount?: number;
  penaltyFee?: number;
  cancelledAt?: string;
  idempotencyKey?: string;
  createdAt: string;
}

export interface WalletTxRecord {
  id: string;
  userId: string;
  type: 'TOPUP' | 'PAYMENT' | 'REFUND';
  amount: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
}

export interface OtpRecord {
  target: string; // email or phone
  email: string;
  phone: string;
  otpCode: string;
  expiresAt: number;
}

export interface PasswordResetTokenRecord {
  token: string;
  email: string;
  userId: string;
  expiresAt: number;
  used: boolean;
  createdAt: string;
}

export interface WebAppStoreData {
  users: CustomerUserRecord[];
  rooms: RoomRecord[];
  bookings: CustomerBookingRecord[];
  walletTxs: WalletTxRecord[];
  otps: OtpRecord[];
  resetTokens: PasswordResetTokenRecord[];
  mailOutbox: OutboxEmailRecord[];
}

const DATA_DIR = path.join(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'webapp-store.json');
const SHARED_MEDIA_FILE = path.resolve(process.cwd(), '../shared/room-media.json');

interface SharedMediaEntry {
  roomName?: string;
  imageUrl?: string;
  gallery?: string[];
  description?: string;
}

const DEFAULT_ROOM_IMAGES: Record<string, string> = {
  'r-01': '/images/rooms/room-alpha.jpg',
  'r-02': '/images/rooms/room-tokyo.jpg',
  'r-03': '/images/rooms/room-newyork.jpg',
  'r-04': '/images/rooms/room-saigon.jpg',
};

function mergeSharedRoomMedia(store: WebAppStoreData): WebAppStoreData {
  let sharedMap: Record<string, SharedMediaEntry> = {};
  try {
    if (fs.existsSync(SHARED_MEDIA_FILE)) {
      sharedMap = JSON.parse(fs.readFileSync(SHARED_MEDIA_FILE, 'utf8')) || {};
    }
  } catch {
    sharedMap = {};
  }

  const sharedEntries = Object.entries(sharedMap);
  store.rooms = (store.rooms || []).map((room) => {
    const direct = sharedMap[room.id];
    const byName = sharedEntries.find(
      ([, v]) => v.roomName && v.roomName.toLowerCase() === room.name.toLowerCase()
    )?.[1];
    const matched = direct || byName;
    const fallbackImg = DEFAULT_ROOM_IMAGES[room.id] || '/images/rooms/room-alpha.jpg';
    const imageUrl = matched?.imageUrl || room.imageUrl || fallbackImg;
    const gallery =
      matched?.gallery && matched.gallery.length > 0
        ? matched.gallery
        : room.gallery && room.gallery.length > 0
        ? room.gallery
        : [imageUrl];
    return {
      ...room,
      imageUrl,
      gallery,
      description: matched?.description || room.description,
    };
  });
  return store;
}

export function toSafeUser(user: CustomerUserRecord): SafeCustomerUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    tierLabel: user.tierLabel,
    walletBalance: user.walletBalance,
    monthlyCancelCount: user.monthlyCancelCount,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function buildInitialStore(): WebAppStoreData {
  const now = Date.now();
  const demoUserId = 'usr-member-001';
  const nowIso = new Date(now).toISOString();
  // [SEC-06] Chỉ seed tài khoản demo ở môi trường Dev/UAT hoặc khi bật tường minh ENABLE_UAT_DEMO_SEED=true
  const runtimeEnv = process.env;
  const seedDemo =
    runtimeEnv['NODE_ENV'] !== 'production' || runtimeEnv['ENABLE_UAT_DEMO_SEED'] === 'true';

  return {
    users: seedDemo
      ? [
          {
            id: demoUserId,
            fullName: 'Nguyễn Văn Hội Viên',
            email: 'member@smartbooking.vn',
            phone: '0901234567',
            passwordHash: hashPassword('Member@123456'),
            role: 'MEMBER',
            tierLabel: 'HỘI VIÊN DOANH NGHIỆP VIP',
            walletBalance: 5000000,
            monthlyCancelCount: 1,
            isActive: true,
            createdAt: '2026-10-01T08:00:00.000Z',
            updatedAt: nowIso,
          },
        ]
      : [],
    rooms: [
      {
        id: 'r-01',
        name: 'Meeting Room Alpha',
        branchName: 'Chi nhánh Quận 1 (Tầng 12)',
        roomType: 'STANDARD',
        capacity: 8,
        hourlyRate: 350000,
        description: 'Phòng họp tiêu chuẩn ánh sáng tự nhiên, phù hợp họp nhóm 6-8 người, trang bị máy chiếu 4K và bảng viết dạ.',
        imageUrl: '/images/rooms/room-alpha.jpg',
        gallery: ['/images/rooms/room-alpha.jpg', '/images/rooms/room-saigon.jpg'],
        amenities: { projector: true, whiteboard: true, videoConf: false },
        currentStatus: 'AVAILABLE',
      },
      {
        id: 'r-02',
        name: 'Executive Boardroom Tokyo',
        branchName: 'Chi nhánh Cầu Giấy (Tầng 8)',
        roomType: 'EXECUTIVE',
        capacity: 16,
        hourlyRate: 650000,
        description: 'Phòng họp điều hành cao cấp cách âm tuyệt đối, tích hợp hệ thống hội nghị truyền hình Polycom 4K.',
        imageUrl: '/images/rooms/room-tokyo.jpg',
        gallery: ['/images/rooms/room-tokyo.jpg', '/images/rooms/room-newyork.jpg'],
        amenities: { projector: true, whiteboard: true, videoConf: true },
        currentStatus: 'AVAILABLE',
      },
      {
        id: 'r-03',
        name: 'Grand Boardroom New York',
        branchName: 'Chi nhánh Quận 1 (Tầng 15)',
        roomType: 'BOARDROOM',
        capacity: 25,
        hourlyRate: 1200000,
        description: 'Hội trường hội đồng quản trị & ký kết hợp đồng quy mô 25 người, màn hình LED 120 inch và âm thanh hội thảo.',
        imageUrl: '/images/rooms/room-newyork.jpg',
        gallery: ['/images/rooms/room-newyork.jpg', '/images/rooms/room-tokyo.jpg'],
        amenities: { projector: true, whiteboard: true, videoConf: true },
        currentStatus: 'AVAILABLE',
      },
      {
        id: 'r-04',
        name: 'Creative Studio Saigon',
        branchName: 'Chi nhánh Quận 3 (Tầng 5)',
        roomType: 'STANDARD',
        capacity: 10,
        hourlyRate: 420000,
        description: 'Không gian sáng tạo linh hoạt cho workshop, brainstorming và họp sản phẩm.',
        imageUrl: '/images/rooms/room-saigon.jpg',
        gallery: ['/images/rooms/room-saigon.jpg', '/images/rooms/room-alpha.jpg'],
        amenities: { projector: true, whiteboard: true, videoConf: true },
        currentStatus: 'LOCKED_PENDING_ONLINE',
        lockRemainingSeconds: 480,
      },
    ],
    bookings: [
      {
        id: 'bkg-101',
        bookingCode: 'BKG-202611-8812',
        userId: demoUserId,
        roomId: 'r-02',
        roomName: 'Executive Boardroom Tokyo',
        branchName: 'Chi nhánh Cầu Giấy (Tầng 8)',
        bookingDate: new Date(now + 30 * 3600 * 1000).toISOString().slice(0, 10),
        slotId: 's-03',
        startTime: new Date(now + 30 * 3600 * 1000).toISOString(),
        endTime: new Date(now + 32 * 3600 * 1000).toISOString(),
        durationHours: 2,
        totalAmount: 1300000,
        paymentMethod: 'PREPAID_WALLET',
        status: 'CONFIRMED',
        qrCodeToken: 'QR-AUTH-SECURE-8812-BKG',
        createdAt: nowIso,
      },
      {
        id: 'bkg-102',
        bookingCode: 'BKG-202611-7744',
        userId: demoUserId,
        roomId: 'r-01',
        roomName: 'Meeting Room Alpha',
        branchName: 'Chi nhánh Quận 1 (Tầng 12)',
        bookingDate: new Date(now + 10 * 3600 * 1000).toISOString().slice(0, 10),
        slotId: 's-04',
        startTime: new Date(now + 10 * 3600 * 1000).toISOString(),
        endTime: new Date(now + 12 * 3600 * 1000).toISOString(),
        durationHours: 2,
        totalAmount: 700000,
        paymentMethod: 'MOMO',
        status: 'CONFIRMED',
        qrCodeToken: 'QR-AUTH-SECURE-7744-BKG',
        createdAt: nowIso,
      },
      {
        id: 'bkg-103',
        bookingCode: 'BKG-202610-5511',
        userId: demoUserId,
        roomId: 'r-03',
        roomName: 'Grand Boardroom New York',
        branchName: 'Chi nhánh Quận 1 (Tầng 15)',
        bookingDate: '2026-10-01',
        slotId: 's-01',
        startTime: '2026-10-01T02:00:00.000Z',
        endTime: '2026-10-01T04:00:00.000Z',
        durationHours: 2,
        totalAmount: 2400000,
        paymentMethod: 'PREPAID_WALLET',
        status: 'COMPLETED',
        qrCodeToken: 'QR-AUTH-EXPIRED-5511',
        createdAt: '2026-09-29T08:00:00.000Z',
      },
    ],
    walletTxs: [
      {
        id: 'wtx-01',
        userId: demoUserId,
        type: 'TOPUP',
        amount: 7000000,
        balanceAfter: 7000000,
        description: 'Nạp tiền vào ví qua MoMo API v3',
        createdAt: '2026-10-01T08:05:00.000Z',
      },
      {
        id: 'wtx-02',
        userId: demoUserId,
        type: 'PAYMENT',
        amount: -2000000,
        balanceAfter: 5000000,
        description: 'Thanh toán các đơn đặt phòng tháng 10-11',
        createdAt: '2026-11-01T09:00:00.000Z',
      },
    ],
    otps: [],
    resetTokens: [],
    mailOutbox: [],
  };
}

export function readStore(): WebAppStoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_FILE)) {
      const init = buildInitialStore();
      fs.writeFileSync(STORE_FILE, JSON.stringify(init, null, 2), 'utf8');
      return mergeSharedRoomMedia(init);
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    return mergeSharedRoomMedia(JSON.parse(raw) as WebAppStoreData);
  } catch {
    return mergeSharedRoomMedia(buildInitialStore());
  }
}

export function writeStore(data: WebAppStoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

