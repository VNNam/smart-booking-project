/**
 * ==============================================================================
 * DỰ ÁN: SMART MEETING ROOM BOOKING SYSTEM — CUSTOMER WEB APP
 * FILE: frontend/web/lib/bookingRules.ts
 * MÔ TẢ: Quy tắc nghiệp vụ cốt lõi đồng bộ Mobile App & BRD v1.4:
 *        - Khung giờ tiêu chuẩn & QIC Rule (ẩn giờ quá khứ theo giờ VN)
 *        - Phụ thu cuối tuần (+15%)
 *        - Chính sách hủy phòng & hoàn tiền phân tầng (>=24h: 100%, 2-24h: 80%, <2h: 0%,
 *          giới hạn tối đa 2 lần hủy miễn phạt/tháng -> lần thứ 3 trần hoàn 70%)
 * ==============================================================================
 */

import { getVnNow, isWeekendDateStr } from './vnTime';

export interface StandardTimeSlot {
  id: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  startMinutes: number;
  durationHours: number;
}

export const STANDARD_TIME_SLOTS: StandardTimeSlot[] = [
  { id: 's-01', startTime: '08:00', endTime: '10:00', startMinutes: 8 * 60, durationHours: 2 },
  { id: 's-02', startTime: '10:00', endTime: '12:00', startMinutes: 10 * 60, durationHours: 2 },
  { id: 's-03', startTime: '13:00', endTime: '15:00', startMinutes: 13 * 60, durationHours: 2 },
  { id: 's-04', startTime: '15:30', endTime: '17:30', startMinutes: 15 * 60 + 30, durationHours: 2 },
  { id: 's-05', startTime: '18:00', endTime: '20:00', startMinutes: 18 * 60, durationHours: 2 },
];

export const WEEKEND_SURCHARGE_MULTIPLIER = 1.15;

export function getApplicableSlotsForDate(dateStr: string, now: Date = new Date()): StandardTimeSlot[] {
  const vnNow = getVnNow(now);
  if (dateStr < vnNow.dateStr) {
    return [];
  }
  if (dateStr === vnNow.dateStr) {
    return STANDARD_TIME_SLOTS.filter((s) => s.startMinutes > vnNow.minutesOfDay);
  }
  return STANDARD_TIME_SLOTS;
}

export function calculateBookingPrice(
  hourlyRate: number,
  durationHours: number,
  dateStr: string
): { baseAmount: number; isWeekend: boolean; multiplier: number; totalAmount: number } {
  const isWeekend = isWeekendDateStr(dateStr);
  const multiplier = isWeekend ? WEEKEND_SURCHARGE_MULTIPLIER : 1.0;
  const baseAmount = Math.round(hourlyRate * durationHours);
  const totalAmount = Math.round(baseAmount * multiplier);
  return { baseAmount, isWeekend, multiplier, totalAmount };
}

export interface CancellationCalculation {
  hoursUntilMeeting: number;
  refundPct: number;
  refundAmount: number;
  penaltyFee: number;
  policyLabel: string;
  monthlyCancelCount: number;
  isCapApplied: boolean;
}

export function calculateCancellationRefund(
  totalAmount: number,
  startTimeIso: string,
  monthlyCancelCount: number,
  nowMs: number = Date.now()
): CancellationCalculation {
  const startMs = new Date(startTimeIso).getTime();
  const hoursUntilMeeting = Math.max(0, (startMs - nowMs) / (1000 * 60 * 60));

  let refundPct = 0;
  let policyLabel = '';

  if (hoursUntilMeeting >= 24) {
    refundPct = 100;
    policyLabel = 'Hủy trước ≥ 24 giờ: Hoàn 100% (Miễn phạt)';
  } else if (hoursUntilMeeting >= 2) {
    refundPct = 80;
    policyLabel = 'Hủy trước 2h - 24h: Hoàn 80% (Phạt 20%)';
  } else {
    refundPct = 0;
    policyLabel = 'Hủy sát giờ < 2h: Không hoàn tiền (Phạt 100%)';
  }

  let isCapApplied = false;
  if (monthlyCancelCount >= 2 && refundPct > 0) {
    refundPct = Math.min(refundPct, 70);
    isCapApplied = true;
  }

  const refundAmount = Math.round((totalAmount * refundPct) / 100);
  const penaltyFee = totalAmount - refundAmount;

  return {
    hoursUntilMeeting,
    refundPct,
    refundAmount,
    penaltyFee,
    policyLabel,
    monthlyCancelCount,
    isCapApplied,
  };
}

