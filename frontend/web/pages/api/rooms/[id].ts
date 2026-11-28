import type { NextApiRequest, NextApiResponse } from 'next';
import { readStore } from '../../../lib/serverStore';
import { getVnNow } from '../../../lib/vnTime';
import { getApplicableSlotsForDate, calculateBookingPrice } from '../../../lib/bookingRules';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const roomId = String(req.query.id || '');
  const dateStr = String(req.query.date || getVnNow().dateStr);

  const store = readStore();
  const room = store.rooms.find((r) => r.id === roomId);
  if (!room) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy phòng họp.' });
  }

  const applicableSlots = getApplicableSlotsForDate(dateStr);
  const bookedSlotIds = new Set(
    store.bookings
      .filter(
        (b) =>
          b.roomId === room.id &&
          b.bookingDate === dateStr &&
          b.status === 'CONFIRMED'
      )
      .map((b) => b.slotId)
  );

  const slots = applicableSlots.map((slot) => {
    const price = calculateBookingPrice(room.hourlyRate, slot.durationHours, dateStr);
    return {
      ...slot,
      status: bookedSlotIds.has(slot.id) ? 'BOOKED' : 'AVAILABLE',
      totalAmount: price.totalAmount,
      isWeekend: price.isWeekend,
    };
  });

  return res.status(200).json({
    success: true,
    room,
    date: dateStr,
    slots,
  });
}

