/**
 * ==============================================================================
 * DỰ ÁN: SMART MEETING ROOM BOOKING SYSTEM — CUSTOMER WEB APP
 * FILE: test/web/customer_webapp.test.ts
 * MÔ TẢ: Bộ kiểm thử tự động cho Security (scrypt, JWT, Reset Token 256-bit),
 *        Quy tắc giờ VN (QIC), Phụ thu cuối tuần +15% và Hủy phòng phân tầng BRD v1.4.
 * ==============================================================================
 */

import {
  hashPassword,
  verifyPassword,
  generateOtp,
  generateResetToken,
  signSessionToken,
  verifySessionToken,
  isValidEmail,
  isValidVnPhone,
  getJwtSecret,
} from '../../frontend/web/lib/security';
import {
  evaluateRateLimit,
  resetRateLimitBuckets,
} from '../../frontend/web/lib/rateLimit';
import {
  getApplicableSlotsForDate,
  calculateBookingPrice,
  calculateCancellationRefund,
} from '../../frontend/web/lib/bookingRules';

describe('Customer Web App — Security & Auth Utilities', () => {
  it('TC-WEB-AUTH-01: Hash mật khẩu scrypt + salt và xác thực chính xác', () => {
    const hash = hashPassword('Secret@2026');
    expect(hash.includes(':')).toBe(true);
    expect(verifyPassword('Secret@2026', hash)).toBe(true);
    expect(verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('TC-WEB-AUTH-02: Sinh OTP 6 chữ số và Reset Token 256-bit (64 ký tự hex)', () => {
    const otp = generateOtp();
    expect(otp).toMatch(/^\d{6}$/);

    const token1 = generateResetToken();
    const token2 = generateResetToken();
    expect(token1).toMatch(/^[a-f0-9]{64}$/);
    expect(token1).not.toBe(token2);
  });

  it('TC-WEB-AUTH-03: Ký và xác thực JWT HMAC-SHA256 hợp lệ, từ chối token bị giả mạo', () => {
    const token = signSessionToken({
      sub: 'usr-001',
      email: 'khach@company.vn',
      phone: '0901234567',
      role: 'CUSTOMER',
    });
    const decoded = verifySessionToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.sub).toBe('usr-001');
    expect(decoded?.email).toBe('khach@company.vn');

    const tampered = `${token.slice(0, -4)}aaaa`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it('TC-WEB-AUTH-04: Validate Email và Số điện thoại Việt Nam', () => {
    expect(isValidEmail('user@smartbooking.vn')).toBe(true);
    expect(isValidEmail('invalid-email')).toBe(false);
    expect(isValidVnPhone('0901234567')).toBe(true);
    expect(isValidVnPhone('+84901234567')).toBe(true);
    expect(isValidVnPhone('12345')).toBe(false);
  });
});

describe('Customer Web App — QIC Slot Rules, Pricing & BRD v1.4 Cancellation', () => {
  it('TC-WEB-SLOT-01: Ẩn các khung giờ đã trôi qua trong ngày hiện tại theo giờ VN', () => {
    // 14:00 giờ VN ngày 2026-11-27 = 07:00 UTC ngày 2026-11-27
    const fakeNow = new Date('2026-11-27T07:00:00.000Z');
    const todaySlots = getApplicableSlotsForDate('2026-11-27', fakeNow);
    // Chỉ còn 15:30-17:30 và 18:00-20:00
    expect(todaySlots.map((s) => s.startTime)).toEqual(['15:30', '18:00']);

    // Ngày mai phải hiện đủ cả 5 khung giờ
    const tomorrowSlots = getApplicableSlotsForDate('2026-11-28', fakeNow);
    expect(tomorrowSlots).toHaveLength(5);

    // Ngày quá khứ trả về rỗng
    expect(getApplicableSlotsForDate('2026-11-26', fakeNow)).toHaveLength(0);
  });

  it('TC-WEB-PRICE-01: Tính giá ngày thường (1.0x) và phụ thu cuối tuần (+15%)', () => {
    // 2026-11-27 là Thứ 6 (ngày thường)
    const weekday = calculateBookingPrice(350000, 2, '2026-11-27');
    expect(weekday.isWeekend).toBe(false);
    expect(weekday.totalAmount).toBe(700000);

    // 2026-11-28 là Thứ 7 (cuối tuần +15%)
    const weekend = calculateBookingPrice(350000, 2, '2026-11-28');
    expect(weekend.isWeekend).toBe(true);
    expect(weekend.totalAmount).toBe(805000);
  });

  it('TC-WEB-CANCEL-01: Hoàn tiền phân tầng BRD v1.4 (>=24h: 100%, 2-24h: 80%, <2h: 0%, quá 2 lần/tháng: trần 70%)', () => {
    const nowMs = new Date('2026-11-27T03:00:00.000Z').getTime();

    // Trước 30h, mới hủy 1 lần -> hoàn 100%
    const tier1 = calculateCancellationRefund(
      1000000,
      new Date(nowMs + 30 * 3600 * 1000).toISOString(),
      1,
      nowMs
    );
    expect(tier1.refundPct).toBe(100);
    expect(tier1.refundAmount).toBe(1000000);
    expect(tier1.isCapApplied).toBe(false);

    // Trước 10h, mới hủy 1 lần -> hoàn 80%
    const tier2 = calculateCancellationRefund(
      1000000,
      new Date(nowMs + 10 * 3600 * 1000).toISOString(),
      1,
      nowMs
    );
    expect(tier2.refundPct).toBe(80);
    expect(tier2.refundAmount).toBe(800000);
    expect(tier2.penaltyFee).toBe(200000);

    // Trước 1h -> hoàn 0%
    const tier3 = calculateCancellationRefund(
      1000000,
      new Date(nowMs + 1 * 3600 * 1000).toISOString(),
      0,
      nowMs
    );
    expect(tier3.refundPct).toBe(0);
    expect(tier3.refundAmount).toBe(0);

    // Trước 30h NHƯNG đã hủy 2 lần trong tháng -> áp trần hoàn 70%
    const capped = calculateCancellationRefund(
      1000000,
      new Date(nowMs + 30 * 3600 * 1000).toISOString(),
      2,
      nowMs
    );
    expect(capped.isCapApplied).toBe(true);
    expect(capped.refundPct).toBe(70);
    expect(capped.refundAmount).toBe(700000);
    expect(capped.penaltyFee).toBe(300000);
  });
});

describe('Customer Web App — Phase 1 Security Hardening (SEC-02 & SEC-04)', () => {
  it('TC-WEB-SEC-01: Fail-fast khi NODE_ENV=production mà thiếu JWT_SECRET hợp lệ (>= 32 ký tự)', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      delete process.env.JWT_SECRET;
      expect(() => getJwtSecret()).toThrow(/JWT_SECRET/);

      process.env.JWT_SECRET = 'short-secret';
      expect(() => getJwtSecret()).toThrow(/JWT_SECRET/);

      process.env.JWT_SECRET = 'a-very-strong-production-secret-key-with-more-than-32-chars';
      expect(getJwtSecret()).toBe('a-very-strong-production-secret-key-with-more-than-32-chars');
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
      process.env.JWT_SECRET = prevSecret;
    }
  });

  it('TC-WEB-SEC-02: Rate Limiter chặn vượt ngưỡng và tự mở lại sau khi hết cửa sổ thời gian', () => {
    resetRateLimitBuckets();
    const t0 = 1_700_000_000_000;
    expect(evaluateRateLimit('login:1.2.3.4', 3, 60_000, t0).allowed).toBe(true);
    expect(evaluateRateLimit('login:1.2.3.4', 3, 60_000, t0 + 1000).allowed).toBe(true);
    expect(evaluateRateLimit('login:1.2.3.4', 3, 60_000, t0 + 2000).allowed).toBe(true);

    const blocked = evaluateRateLimit('login:1.2.3.4', 3, 60_000, t0 + 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    // Sau 61 giây cửa sổ trượt mở lại
    expect(evaluateRateLimit('login:1.2.3.4', 3, 60_000, t0 + 61_000).allowed).toBe(true);
  });
});

