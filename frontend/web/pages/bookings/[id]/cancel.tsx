import React, { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import WebHeader from '../../../components/WebHeader';
import { CustomerAuth, ClientUser } from '../../../lib/clientAuth';
import { calculateCancellationRefund } from '../../../lib/bookingRules';
import { formatVND, formatVnDateTime } from '../../../lib/vnTime';

interface BookingDetail {
  id: string;
  bookingCode: string;
  roomName: string;
  branchName: string;
  startTime: string;
  endTime: string;
  totalAmount: number;
  status: string;
}

export default function CancelBookingPage() {
  const router = useRouter();
  const bookingId = typeof router.query.id === 'string' ? router.query.id : '';

  const [user, setUser] = useState<ClientUser | null>(null);
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneResult, setDoneResult] = useState<any | null>(null);

  useEffect(() => {
    if (!bookingId) return;
    if (!CustomerAuth.getToken()) {
      router.replace(`/login?redirect=${encodeURIComponent(router.asPath)}`);
      return;
    }
    CustomerAuth.authFetch('/api/account/profile')
      .then((res) => res.json())
      .then((json) => {
        if (json.success) {
          setUser(json.user);
          const found = (json.bookings || []).find((b: BookingDetail) => b.id === bookingId);
          setBooking(found || null);
        }
      })
      .finally(() => setLoading(false));
  }, [bookingId, router]);

  const calculation = useMemo(() => {
    if (!booking || !user) return null;
    return calculateCancellationRefund(
      booking.totalAmount,
      booking.startTime,
      user.monthlyCancelCount
    );
  }, [booking, user]);

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await CustomerAuth.authFetch(`/api/bookings/${booking.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || 'Không thể hủy đặt phòng.');
      } else {
        if (json.user) CustomerAuth.updateUser(json.user);
        setDoneResult(json);
      }
    } catch {
      setError('Lỗi kết nối máy chủ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Head>
        <title>Hủy Đặt Phòng & Hoàn Tiền | Smart Meeting Room</title>
      </Head>
      <WebHeader />

      <main className="flex-1 max-w-2xl w-full mx-auto p-6 space-y-6">
        <Link href="/bookings" className="text-xs text-slate-500 hover:text-emerald-700 inline-block">
          ← Quay lại Lịch sử đặt phòng
        </Link>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Đang tải thông tin đơn...</div>
        ) : doneResult ? (
          <div className="bg-white border border-slate-200 shadow-sm rounded-3xl p-8 text-center space-y-4">
            <div className="text-5xl text-emerald-700">✓</div>
            <h1 className="text-xl font-bold text-slate-900">Hủy Đặt Phòng Thành Công</h1>
            <p className="text-xs text-slate-700 leading-relaxed">{doneResult.message}</p>
            <Link
              href="/bookings"
              className="inline-block px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
            >
              Quay Về Lịch Sử Đặt Phòng
            </Link>
          </div>
        ) : !booking || !calculation ? (
          <div className="py-12 text-center text-sm text-rose-700">Không tìm thấy đơn đặt phòng.</div>
        ) : (
          <form onSubmit={handleConfirmCancel} className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Hủy Đơn Đặt Phòng</h1>
              <p className="text-xs text-slate-500">
                Chính sách hoàn tiền phân tầng tự động (BRD v1.4)
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-500/30 text-rose-800 text-xs">
                ⚠️ {error}
              </div>
            )}

            <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-5 space-y-2 text-xs">
              <div className="font-mono font-bold text-blue-700">{booking.bookingCode}</div>
              <div className="text-base font-bold text-slate-900">{booking.roomName}</div>
              <div className="text-slate-500">
                Thời gian họp: {formatVnDateTime(booking.startTime)}
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200">
                <span className="text-slate-500">Tổng tiền đã thanh toán:</span>
                <span className="font-bold text-slate-900">{formatVND(booking.totalAmount)}</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-5 space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Dự Tính Tài Chính Khi Hủy</h2>
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-500/30 text-amber-800 font-semibold">
                {calculation.policyLabel}
              </div>

              {calculation.isCapApplied && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-500/30 text-rose-800">
                  ⚠️ Bạn đã sử dụng hết 2 lần hủy miễn phạt trong tháng ({calculation.monthlyCancelCount}/2). Áp dụng mức trần hoàn tối đa 70% theo quy định chống găm phòng.
                </div>
              )}

              <div className="flex justify-between">
                <span className="text-slate-500">Tỷ lệ hoàn tiền:</span>
                <span className="font-bold text-emerald-700">{calculation.refundPct}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Phí phạt hủy phòng:</span>
                <span className="font-bold text-rose-700">{formatVND(calculation.penaltyFee)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                <span className="font-bold text-slate-900">Số tiền hoàn trả vào Ví:</span>
                <span className="font-black text-emerald-700">
                  {formatVND(calculation.refundAmount)}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-5 space-y-2">
              <label className="block text-xs font-bold text-slate-900">Lý Do Hủy Phòng *</label>
              <textarea
                required
                minLength={3}
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ví dụ: Khách dời lịch công tác, đổi sang phòng họp lớn hơn..."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:border-rose-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-sm transition"
            >
              {submitting ? 'Đang Xử Lý Hủy...' : 'Xác Nhận Hủy Đặt Phòng & Nhận Hoàn Tiền'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

