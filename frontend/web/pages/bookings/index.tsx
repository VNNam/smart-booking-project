import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import WebHeader from '../../components/WebHeader';
import QrCodeSvg from '../../components/QrCodeSvg';
import { CustomerAuth } from '../../lib/clientAuth';
import { formatVND, formatVnDateTime } from '../../lib/vnTime';

interface BookingRecord {
  id: string;
  bookingCode: string;
  roomName: string;
  branchName: string;
  startTime: string;
  endTime: string;
  totalAmount: number;
  paymentMethod: string;
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED_REFUNDED';
  qrCodeToken: string;
  refundAmount?: number;
}

export default function BookingsHistoryPage() {
  const router = useRouter();
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [selectedTab, setSelectedTab] = useState<'UPCOMING' | 'PAST'>('UPCOMING');
  const [loading, setLoading] = useState(true);
  const [qrModalBooking, setQrModalBooking] = useState<BookingRecord | null>(null);

  useEffect(() => {
    if (!CustomerAuth.getToken()) {
      router.replace('/login?redirect=/bookings');
      return;
    }
    CustomerAuth.authFetch('/api/bookings')
      .then((res) => {
        if (res.status === 401) {
          CustomerAuth.clearSession();
          router.replace('/login?redirect=/bookings');
          return null;
        }
        return res.json();
      })
      .then((json) => {
        if (json?.success && Array.isArray(json.data)) {
          setBookings(json.data);
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  const filtered = bookings.filter((b) =>
    selectedTab === 'UPCOMING' ? b.status === 'CONFIRMED' : b.status !== 'CONFIRMED'
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Head>
        <title>Lịch Sử Đặt Phòng & Mã QR | Smart Meeting Room</title>
      </Head>
      <WebHeader />

      <main className="flex-1 max-w-5xl w-full mx-auto p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Lịch Sử Đặt Phòng & QR Check-in</h1>
            <p className="text-xs text-slate-500">
              Xuất trình mã QR tại quầy Lễ tân hoặc cửa phòng họp để check-in nhanh chóng
            </p>
          </div>
          <Link
            href="/rooms"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs w-fit"
          >
            + Đặt Phòng Mới
          </Link>
        </div>

        {/* Tabs */}
        <div className="flex bg-white border border-slate-200 shadow-sm rounded-2xl p-1.5 max-w-md text-xs font-bold">
          <button
            onClick={() => setSelectedTab('UPCOMING')}
            className={`flex-1 py-2 rounded-xl transition ${
              selectedTab === 'UPCOMING' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-500'
            }`}
          >
            Sắp Tới ({bookings.filter((b) => b.status === 'CONFIRMED').length})
          </button>
          <button
            onClick={() => setSelectedTab('PAST')}
            className={`flex-1 py-2 rounded-xl transition ${
              selectedTab === 'PAST' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-500'
            }`}
          >
            Lịch Sử / Đã Hủy ({bookings.filter((b) => b.status !== 'CONFIRMED').length})
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Đang tải lịch sử đặt phòng...</div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-10 text-center text-xs text-slate-500">
            Chưa có đơn đặt phòng nào trong mục này.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((item) => {
              const isUpcoming = item.status === 'CONFIRMED';
              return (
                <div
                  key={item.id}
                  className="bg-white border border-slate-200 shadow-sm rounded-2xl p-5 space-y-3 shadow-lg"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs font-bold text-blue-700">
                        {item.bookingCode}
                      </div>
                      <h2 className="text-base font-bold text-slate-900 mt-0.5">{item.roomName}</h2>
                      <p className="text-[11px] text-slate-500">{item.branchName}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                        isUpcoming
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-500/30'
                          : item.status === 'CANCELLED'
                          ? 'bg-rose-50 text-rose-700 border border-rose-500/30'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className="text-xs space-y-1.5 pt-2 border-t border-slate-200">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Bắt đầu:</span>
                      <span className="text-slate-800 font-medium">
                        {formatVnDateTime(item.startTime)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Kết thúc:</span>
                      <span className="text-slate-800 font-medium">
                        {formatVnDateTime(item.endTime)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Tổng thanh toán:</span>
                      <span className="font-bold text-emerald-700">{formatVND(item.totalAmount)}</span>
                    </div>
                    {typeof item.refundAmount === 'number' && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Đã hoàn vào ví:</span>
                        <span className="font-bold text-amber-700">{formatVND(item.refundAmount)}</span>
                      </div>
                    )}
                  </div>

                  {isUpcoming && (
                    <div className="flex gap-2.5 pt-2">
                      <button
                        onClick={() => setQrModalBooking(item)}
                        className="flex-1 py-2 rounded-xl bg-blue-50 hover:bg-sky-500/25 border border-sky-500/30 text-blue-800 text-xs font-bold transition"
                      >
                        📱 Mã QR Check-in
                      </button>
                      <Link
                        href={`/bookings/${item.id}/cancel`}
                        className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-500/25 border border-rose-500/30 text-rose-800 text-xs font-bold transition"
                      >
                        Hủy Lịch
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {qrModalBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 shadow-sm rounded-3xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-base font-bold text-slate-900">Mã QR Check-in Phòng Họp</h3>
            <p className="text-xs text-slate-500">{qrModalBooking.roomName}</p>
            <QrCodeSvg value={qrModalBooking.qrCodeToken} size={180} />
            <div className="font-mono text-[11px] text-blue-700 bg-slate-100 p-2 rounded-lg">
              {qrModalBooking.qrCodeToken}
            </div>
            <p className="text-[11px] text-slate-500">
              Xuất trình mã QR này tại quầy Lễ tân hoặc trước cửa phòng họp để mở khóa cửa.
            </p>
            <button
              onClick={() => setQrModalBooking(null)}
              className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-900"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

