import React, { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import WebHeader from '../../components/WebHeader';
import { formatVND } from '../../lib/vnTime';

interface RoomItem {
  id: string;
  name: string;
  branchName: string;
  roomType: 'STANDARD' | 'EXECUTIVE' | 'BOARDROOM';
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
  currentStatus: 'AVAILABLE' | 'LOCKED_PENDING_ONLINE' | 'BOOKED';
  lockRemainingSeconds?: number;
}

export default function RoomsPage() {
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCapacity, setSelectedCapacity] = useState<number | null>(null);
  const [filterProjector, setFilterProjector] = useState(false);
  const [filterVideoConf, setFilterVideoConf] = useState(false);

  useEffect(() => {
    fetch('/api/rooms')
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setRooms(json.data);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredRooms = useMemo(() => {
    return rooms.filter((room) => {
      const q = searchQuery.trim().toLowerCase();
      const matchQ =
        !q ||
        room.name.toLowerCase().includes(q) ||
        room.branchName.toLowerCase().includes(q);
      const matchCap = selectedCapacity ? room.capacity >= selectedCapacity : true;
      const matchProj = filterProjector ? room.amenities.projector : true;
      const matchVideo = filterVideoConf ? room.amenities.videoConf : true;
      return matchQ && matchCap && matchProj && matchVideo;
    });
  }, [rooms, searchQuery, selectedCapacity, filterProjector, filterVideoConf]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Head>
        <title>Tìm Phòng Họp Thông Minh | Smart Meeting Room</title>
      </Head>
      <WebHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto p-6 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">Tìm Phòng Họp Thông Minh</h1>
          <p className="text-xs text-slate-500">
            Xem hình ảnh không gian thực tế, lọc theo chi nhánh, sức chứa và thiết bị hội nghị
          </p>
        </div>

        {/* Search & Filter Bar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="🔍 Tìm theo tên phòng hoặc chi nhánh (Quận 1, Cầu Giấy, Tokyo, Alpha...)"
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white transition"
          />

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {[8, 16, 25].map((cap) => (
              <button
                key={cap}
                onClick={() => setSelectedCapacity(selectedCapacity === cap ? null : cap)}
                className={`px-3.5 py-1.5 rounded-full font-semibold border transition ${
                  selectedCapacity === cap
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400 hover:text-emerald-700'
                }`}
              >
                👥 ≥ {cap} người
              </button>
            ))}

            <button
              onClick={() => setFilterProjector(!filterProjector)}
              className={`px-3.5 py-1.5 rounded-full font-semibold border transition ${
                filterProjector
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400 hover:text-emerald-700'
              }`}
            >
              📽️ Máy chiếu 4K
            </button>

            <button
              onClick={() => setFilterVideoConf(!filterVideoConf)}
              className={`px-3.5 py-1.5 rounded-full font-semibold border transition ${
                filterVideoConf
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400 hover:text-emerald-700'
              }`}
            >
              📹 Video Conference
            </button>
          </div>
        </div>

        {/* Rooms Grid */}
        {loading ? (
          <div className="text-center py-12 text-sm text-slate-500">Đang tải danh sách phòng họp...</div>
        ) : filteredRooms.length === 0 ? (
          <div className="text-center py-12 text-sm text-slate-500 bg-white rounded-2xl border border-slate-200">
            Không tìm thấy phòng họp phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredRooms.map((room) => {
              const isAvailable = room.currentStatus === 'AVAILABLE';
              const isLocked = room.currentStatus === 'LOCKED_PENDING_ONLINE';
              return (
                <div
                  key={room.id}
                  className={`group bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between shadow-sm transition-all ${
                    isAvailable ? 'hover:shadow-xl hover:border-emerald-300 hover:-translate-y-0.5' : 'opacity-80'
                  }`}
                >
                  <div>
                    {/* Full-bleed 16:9 Room Image */}
                    <div className="aspect-[16/9] bg-slate-100 relative overflow-hidden">
                      <img
                        src={room.imageUrl || '/images/rooms/room-alpha.jpg'}
                        alt={room.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/95 text-slate-800 shadow-sm">
                        {room.roomType}
                      </span>
                      {isAvailable && (
                        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 shadow-sm">
                          ● Còn trống
                        </span>
                      )}
                      {isLocked && (
                        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200 shadow-sm">
                          ⏳ Giữ chỗ (8p)
                        </span>
                      )}
                      {room.currentStatus === 'BOOKED' && (
                        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-200 text-slate-700 shadow-sm">
                          ✕ Đã đặt
                        </span>
                      )}
                      {room.gallery && room.gallery.length > 1 && (
                        <span className="absolute bottom-3 right-3 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-900/75 text-white backdrop-blur">
                          🖼️ {room.gallery.length} ảnh
                        </span>
                      )}
                    </div>

                    <div className="p-5 space-y-3">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900">{room.name}</h2>
                        <p className="text-xs text-slate-500 mt-0.5">📍 {room.branchName}</p>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">{room.description}</p>

                      <div className="flex flex-wrap gap-2 text-[11px]">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
                          👥 {room.capacity} chỗ
                        </span>
                        {room.amenities.projector && (
                          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
                            📽️ Máy chiếu 4K
                          </span>
                        )}
                        {room.amenities.whiteboard && (
                          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
                            📝 Bảng trắng
                          </span>
                        )}
                        {room.amenities.videoConf && (
                          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
                            📹 Video Conf
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="px-5 py-4 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-lg font-black text-emerald-700">
                        {formatVND(room.hourlyRate)}
                      </span>
                      <span className="text-xs text-slate-500"> / giờ</span>
                    </div>
                    {isAvailable ? (
                      <Link
                        href={`/rooms/${room.id}`}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition"
                      >
                        Xem Ảnh & Chọn Giờ →
                      </Link>
                    ) : (
                      <span className="px-4 py-2 rounded-xl bg-slate-200 text-slate-500 font-bold text-xs cursor-not-allowed">
                        Tạm Không Khả Dụng
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
