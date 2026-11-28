import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import WebHeader from '../components/WebHeader';
import { formatVND } from '../lib/vnTime';

interface FeaturedRoom {
  id: string;
  name: string;
  branchName: string;
  roomType: string;
  capacity: number;
  hourlyRate: number;
  imageUrl: string;
  currentStatus: string;
}

export default function HomePage() {
  const [rooms, setRooms] = useState<FeaturedRoom[]>([]);

  useEffect(() => {
    fetch('/api/rooms')
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setRooms(json.data);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Head>
        <title>Smart Meeting Room | Đặt Phòng Họp Thông Minh</title>
      </Head>
      <WebHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-10 space-y-12">
        {/* Bright Modern Hospitality Hero */}
        <section className="bg-gradient-to-br from-white via-emerald-50/40 to-sky-50/60 border border-slate-200 rounded-3xl p-6 sm:p-10 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold">
              ✨ Không Gian Họp Chuẩn Doanh Nghiệp — Đồng bộ Web & Mobile
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 leading-tight tracking-tight">
              Đặt Phòng Họp Chuyên Nghiệp & Thanh Toán Tức Thì Trong 30 Giây
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
              Trải nghiệm không gian họp ngập tràn ánh sáng tự nhiên, tra cứu khung giờ theo thời gian thực,
              giữ chỗ an toàn 10 phút, thanh toán qua Ví thành viên / MoMo / VNPAY và nhận mã QR Check-in ngay lập tức.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/rooms"
                className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 transition"
              >
                🏢 Khám Phá & Đặt Phòng Ngay →
              </Link>
              <Link
                href="/register"
                className="px-6 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-semibold text-sm transition"
              >
                ✨ Đăng Ký Hội Viên
              </Link>
              <Link
                href="/bookings"
                className="px-5 py-3 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 font-semibold text-sm transition"
              >
                📱 Lịch Đặt & Mã QR
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden shadow-xl border border-slate-200 bg-white relative aspect-[16/10]">
              <img
                src={rooms[1]?.imageUrl || '/images/rooms/room-tokyo.jpg'}
                alt="Không gian phòng họp Executive"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-3 left-3 right-3 bg-white/95 backdrop-blur rounded-xl px-4 py-2.5 border border-slate-200 flex items-center justify-between shadow-sm">
                <div>
                  <div className="text-xs font-bold text-slate-900">Executive Boardroom Tokyo</div>
                  <div className="text-[11px] text-slate-500">Ánh sáng tự nhiên • 16 chỗ • Video 4K</div>
                </div>
                <span className="text-xs font-extrabold text-emerald-700">650.000đ/h</span>
              </div>
            </div>
          </div>
        </section>

        {/* Featured Rooms Gallery */}
        <section className="space-y-5">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Không Gian Phòng Họp Nổi Bật</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Hình ảnh thực tế được quản lý và đồng bộ trực tiếp từ hệ thống Quản trị
              </p>
            </div>
            <Link href="/rooms" className="text-xs font-bold text-emerald-700 hover:text-emerald-800">
              Xem tất cả phòng →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {rooms.map((room) => (
              <Link
                key={room.id}
                href={`/rooms/${room.id}`}
                className="group bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all flex flex-col"
              >
                <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                  <img
                    src={room.imageUrl || '/images/rooms/room-alpha.jpg'}
                    alt={room.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/95 text-slate-800 shadow-sm">
                    {room.roomType}
                  </span>
                  <span
                    className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-sm ${
                      room.currentStatus === 'AVAILABLE'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {room.currentStatus === 'AVAILABLE' ? '● Còn trống' : '⏳ Giữ chỗ'}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition">
                      {room.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">📍 {room.branchName}</p>
                  </div>
                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500">👥 {room.capacity} chỗ</span>
                    <span className="text-sm font-black text-emerald-700">
                      {formatVND(room.hourlyRate)}
                      <span className="text-[10px] font-normal text-slate-500">/h</span>
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Feature Grid */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-xl">
              🔍
            </div>
            <h3 className="text-sm font-bold text-slate-900">Lọc Phòng & Giờ Thực Tế</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tìm theo chi nhánh, sức chứa, máy chiếu 4K, Video Conference. Tự động ẩn khung giờ quá khứ theo chuẩn giờ Việt Nam.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center text-xl">
              🛡️
            </div>
            <h3 className="text-sm font-bold text-slate-900">Giữ Chỗ 10 Phút & Idempotency</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Đồng hồ đếm ngược 10 phút giữ phòng an toàn, chống trùng thanh toán với Idempotency-Key và hoàn tiền phân tầng minh bạch.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center text-xl">
              📱
            </div>
            <h3 className="text-sm font-bold text-slate-900">Mã QR Check-in Chuẩn Quốc Tế</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Xuất trình mã QR chuẩn ISO/IEC 18004 ngay tại quầy Lễ tân hoặc cửa phòng họp để check-in tức thì.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
