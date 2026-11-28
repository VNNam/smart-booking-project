/**
 * ==============================================================================
 * DỰ ÁN: SMART MEETING ROOM BOOKING SYSTEM — CUSTOMER WEB APP
 * FILE: frontend/web/lib/security.ts
 * MÔ TẢ: Mã hóa mật khẩu (scrypt + salt), sinh OTP, sinh Reset Token 256-bit
 *        và ký/xác thực JWT HMAC-SHA256 không phụ thuộc thư viện ngoài.
 * ==============================================================================
 */

import crypto from 'crypto';

const DEV_FALLBACK_JWT_SECRET =
  'smart-booking-customer-webapp-dev-only-jwt-secret-v1-2026';

/**
 * [SEC-02] Fail-fast ở môi trường Production nếu thiếu JWT_SECRET hoặc secret quá ngắn (< 32 ký tự).
 */
export function getJwtSecret(): string {
  const runtimeEnv = process.env;
  const envSecret = runtimeEnv['JWT_SECRET']?.trim();
  if (runtimeEnv['NODE_ENV'] === 'production') {
    if (!envSecret || envSecret.length < 32) {
      throw new Error(
        '[SECURITY FATAL] Biến môi trường JWT_SECRET (>= 32 ký tự) là BẮT BUỘC ở môi trường Production.'
      );
    }
    return envSecret;
  }
  return envSecret || DEV_FALLBACK_JWT_SECRET;
}

export interface SessionTokenPayload {
  sub: string;
  email: string;
  phone: string;
  role: 'CUSTOMER' | 'MEMBER';
  iat: number;
  exp: number;
}

export function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(plainPassword: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(plainPassword, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derived.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derived, originalBuf);
}

export function generateOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateResetToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/') + pad;
  return Buffer.from(normalized, 'base64').toString('utf8');
}

export function signSessionToken(
  payload: Omit<SessionTokenPayload, 'iat' | 'exp'>,
  ttlSeconds = 8 * 3600
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload: SessionTokenPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(fullPayload));
  const signature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${headerB64}.${payloadB64}`)
    .digest();
  const sigB64 = base64UrlEncode(signature);
  return `${headerB64}.${payloadB64}.${sigB64}`;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', getJwtSecret()).update(`${headerB64}.${payloadB64}`).digest()
    );
    const sigBuf = Buffer.from(sigB64);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const payload = JSON.parse(base64UrlDecode(payloadB64)) as SessionTokenPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function extractBearerToken(authHeader?: string | string[]): string | null {
  if (!authHeader || Array.isArray(authHeader)) return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidVnPhone(phone: string): boolean {
  return /^(0|\+84)[0-9]{9,10}$/.test(phone.trim().replace(/\s+/g, ''));
}

