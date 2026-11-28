import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import WebHeader from '../../components/WebHeader';
import {
  getVnNow,
  addDaysToDateStr,
  nextWeekendDateStr,
  isWeekendDateStr,
  formatVND,
} from '../../lib/vnTime';

interface SlotOption {
  id: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  status: 'AVAILABLE' | 'BOOKED';
  totalAmount: number;
  isWeekend: boolean;
}

interface RoomDetail {
  id: string;
  name: string;
  branchName: string;
  roomType: string;
  capacity: number;
  hourlyRate: number;
  description: string;
  imageUrl: string;
  gallery?: string[];
  amenities: {
    projector: boolean;
    whiteboard: boolean;
    videoConf: boolean;
  };
}

export default function RoomDetailPage() {
  const router = useRouter();
  const roomId = typeof router.query.id === 'string' ? router.query.id : '';

  const todayStr = getVnNow().dateStr;
  const tomorrowStr = addDaysToDateStr(todayStr, 1);
  const weekendStr = nextWeekendDateStr(todayStr);

  const [selectedDate, setSelectedDate] = useState<string>(tomorrowStr);
  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState<number>(0);
  const [slots, setSlots] = useState<SlotOption[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<SlotOption | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!roomId) return;
    setLoading(true);
    setSelectedSlot(null);
    fetch(`/api/rooms/${roomId}?date=${encodeURIComponent(selectedDate)}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success) {
          setRoom(json.room);
          setSlots(json.slots || []);
          setActivePhotoIdx(0);
        }
      })
      .finally(() => setLoading(false));
  }, [roomId, selectedDate]);

  const isWeekend = isWeekendDateStr(selectedDate);
  const galleryPhotos = room
    ? room.gallery && room.gallery.length > 0
      ? room.gallery
      : [room.imageUrl || '/images/rooms/room-alpha.jpg']
    : [];

  const handleProceedCheckout = () => {
    if (!room || !selectedSlot) return;
    router.push({
      pathname: '/checkout',
      query: {
        roomId: room.id,
        roomName: room.name,
        branchName: room.branchName,
        slotId: selectedSlot.id,
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
        durationHours: String(selectedSlot.durationHours),
        date: selectedDate,
        totalAmount: String(selectedSlot.totalAmount),
      },
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Head>
        <title>{room ? `${room.name} | Smart Meeting Room` : 'Chi Tiết Phòng Họp'}</title>
      </Head>
      <WebHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto p-6 space-y-6">
        <Link href="/rooms" className="text-xs font-semibold text-slate-600 hover:text-emerald-700 inline-block">
          ← Quay lại danh sách phòng
        </Link>

        {loading && !room ? (
          <div className="py-12 text-center text-sm text-slate-500">Đang tải thông tin phòng...</div>
        ) : !room ? (
          <div className="py-12 text-center text-sm text-rose-600">Không tìm thấy phòng họp.</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Interactive Photo Gallery Card */}
              <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
                <div className="aspect-[16/9] bg-slate-100 relative overflow-hidden">
                  <img
                    src={galleryPhotos[activePhotoIdx] || room.imageUrl}
                    alt={room.name}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase bg-white/95 text-emerald-700 shadow-sm">
                    {room.roomType}
                  </span>
                  {galleryPhotos.length > 1 && (
                    <div className="absolute bottom-3.5 right-3.5 flex items-center space-x-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setActivePhotoIdx((i) => (i - 1 + galleryPhotos.length) % galleryPhotos.length)
                        }
                        className="w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-800 font-bold text-xs shadow"
                        aria-label="Ảnh trước"
                      >
                        ‹
                      </button>
                      <span className="px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-[11px] font-semibold">
                        {activePhotoIdx + 1} / {galleryPhotos.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActivePhotoIdx((i) => (i + 1) % galleryPhotos.length)}
                        className="w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-800 font-bold text-xs shadow"
                        aria-label="Ảnh tiếp theo"
                      >
                        ›
                      </button>
                    </div>
                  )}
                </div>

                {galleryPhotos.length > 1 && (
                  <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex gap-2.5 overflow-x-auto">
                    {galleryPhotos.map((src, idx) => (
                      <button
                        key={`${src}-${idx}`}
                        type="button"
                        onClick={() => setActivePhotoIdx(idx)}
                        className={`w-24 h-14 rounded-xl overflow-hidden border-2 shrink-0 transition ${
                          idx === activePhotoIdx
                            ? 'border-emerald-600 shadow-sm'
                            : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img src={src} alt={`${room.name} ${idx + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}

                <div className="p-6 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h1 className="text-2xl font-bold text-slate-900">{room.name}</h1>
                      <p className="text-xs text-slate-500 mt-0.5">📍 {room.branchName}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-black text-emerald-700">
                        {formatVND(room.hourlyRate)}
                      </div>
                      <div className="text-[11px] text-slate-500">mỗi giờ</div>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{room.description}</p>
                  <div className="flex flex-wrap gap-2 pt-2 text-xs">
                    <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-medium">
                      👥 Sức chứa: {room.capacity} người
                    </span>
                    {room.amenities.projector && (
                      <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-medium">
                        📽️ Máy chiếu 4K
                      </span>
                    )}
                    {room.amenities.whiteboard && (
                      <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-medium">
                        📝 Bảng viết dạ
                      </span>
                    )}
                    {room.amenities.videoConf && (
                      <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-medium">
                        📹 Video Conference
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Date & Time Slot Selector */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-sm font-bold text-slate-900">Chọn Ngày & Khung Giờ Họp</h2>
                  <input
                    type="date"
                    min={todayStr}
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    onClick={() => setSelectedDate(todayStr)}
                    className={`px-3.5 py-1.5 rounded-xl font-semibold border transition ${
                      selectedDate === todayStr
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400'
                    }`}
                  >
                    Hôm nay ({todayStr})
                  </button>
                  <button
                    onClick={() => setSelectedDate(tomorrowStr)}
                    className={`px-3.5 py-1.5 rounded-xl font-semibold border transition ${
                      selectedDate === tomorrowStr
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400'
                    }`}
                  >
                    Ngày mai ({tomorrowStr})
                  </button>
                  <button
                    onClick={() => setSelectedDate(weekendStr)}
                    className={`px-3.5 py-1.5 rounded-xl font-semibold border transition ${
                      selectedDate === weekendStr
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-amber-400'
                    }`}
                  >
                    Cuối tuần ({weekendStr} • +15%)
                  </button>
                </div>

                {isWeekend && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
                    ⚡ Ngày cuối tuần (Thứ 7 / Chủ Nhật): áp dụng phụ thu vận hành +15% theo quy chuẩn BRD v1.4.
                  </div>
                )}

                {slots.length === 0 ? (
                  <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                    Không còn khung giờ khả dụng trong ngày {selectedDate} (các khung giờ đã trôi qua theo giờ Việt Nam đã được tự động ẩn). Vui lòng chọn ngày mai hoặc ngày khác.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {slots.map((slot) => {
                      const isSelected = selectedSlot?.id === slot.id;
                      const available = slot.status === 'AVAILABLE';
                      return (
                        <button
                          key={slot.id}
                          disabled={!available}
                          onClick={() => setSelectedSlot(slot)}
                          className={`p-3.5 rounded-xl border text-left transition ${
                            isSelected
                              ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20'
                              : available
                              ? 'border-slate-200 bg-white hover:border-emerald-400'
                              : 'border-slate-200 bg-slate-100 opacity-50 cursor-not-allowed'
                          }`}
                        >
                          <div
                            className={`text-sm font-bold ${
                              isSelected ? 'text-emerald-800' : 'text-slate-900'
                            }`}
                          >
                            {slot.startTime} - {slot.endTime}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            {available ? `Còn trống • ${formatVND(slot.totalAmount)}` : 'Đã được đặt'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Policy Box */}
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-1.5 text-xs">
                <div className="font-bold text-amber-900">
                  📋 Chính Sách Hủy Đa Tầng (BRD v1.4):
                </div>
                <div className="text-amber-900/80">• Hủy trước ≥ 24 giờ: Hoàn 100% tiền về ví.</div>
                <div className="text-amber-900/80">• Hủy trước 2h - 24h: Hoàn 80% (Phạt 20%).</div>
                <div className="text-amber-900/80">• Hủy sát giờ &lt; 2h: Không hoàn tiền (Phạt 100%).</div>
                <div className="text-amber-900/80">
                  • Tối đa 2 lần hủy miễn phạt/tháng (Từ lần thứ 3 áp mức trần hoàn tối đa 70%).
                </div>
              </div>
            </div>

            {/* Sticky Summary Sidebar */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 h-fit space-y-4 sticky top-24 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">Tóm Tắt Đặt Phòng</h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Phòng:</span>
                  <span className="font-bold text-slate-900">{room.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Ngày sử dụng:</span>
                  <span className="font-mono font-semibold text-slate-800">{selectedDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Khung giờ:</span>
                  <span className="font-semibold text-slate-800">
                    {selectedSlot ? `${selectedSlot.startTime} - ${selectedSlot.endTime}` : 'Chưa chọn'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Phụ thu cuối tuần:</span>
                  <span className="text-amber-700 font-semibold">{isWeekend ? '+15%' : 'Không'}</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-slate-200 text-sm">
                  <span className="font-bold text-slate-900">Tổng tạm tính:</span>
                  <span className="font-black text-emerald-700">
                    {formatVND(selectedSlot ? selectedSlot.totalAmount : 0)}
                  </span>
                </div>
              </div>

              <button
                disabled={!selectedSlot}
                onClick={handleProceedCheckout}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition"
              >
                Tiến Hành Giữ Chỗ 10 Phút & Thanh Toán →
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
