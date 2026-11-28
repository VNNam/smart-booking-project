/**
 * ==============================================================================
 * DỰ ÁN: SMART MEETING ROOM BOOKING SYSTEM — CUSTOMER WEB APP
 * FILE: frontend/web/lib/vnTime.ts
 * MÔ TẢ: Helper ngày/giờ theo múi giờ nghiệp vụ Asia/Ho_Chi_Minh (UTC+7)
 * ==============================================================================
 */

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface VnNow {
  dateStr: string; // YYYY-MM-DD
  minutesOfDay: number; // 0..1439
  dayOfWeek: number; // 0 = CN ... 6 = Thứ 7
  timeStr: string; // HH:mm
}

export function getVnNow(now: Date = new Date()): VnNow {
  const shifted = new Date(now.getTime() + VN_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  return {
    dateStr: `${y}-${m}-${d}`,
    minutesOfDay: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
    dayOfWeek: shifted.getUTCDay(),
    timeStr: `${hh}:${mm}`,
  };
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + days * 24 * 60 * 60 * 1000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

export function dayOfWeekOfDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
}

export function isWeekendDateStr(dateStr: string): boolean {
  const dow = dayOfWeekOfDateStr(dateStr);
  return dow === 0 || dow === 6;
}

export function nextWeekendDateStr(fromDateStr: string): string {
  for (let i = 1; i <= 7; i++) {
    const candidate = addDaysToDateStr(fromDateStr, i);
    if (isWeekendDateStr(candidate)) return candidate;
  }
  return addDaysToDateStr(fromDateStr, 2);
}

export function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

export function formatVnDateTime(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const shifted = new Date(d.getTime() + VN_OFFSET_MS);
  const dd = String(shifted.getUTCDate()).padStart(2, '0');
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = shifted.getUTCFullYear();
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mi = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mi} ${dd}/${mm}/${yyyy}`;
}

