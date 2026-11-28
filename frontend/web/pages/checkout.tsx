import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import WebHeader from '../components/WebHeader';
import CountdownTimer from '../components/CountdownTimer';
import QrCodeSvg from '../components/QrCodeSvg';
import { CustomerAuth, ClientUser } from '../lib/clientAuth';
import { formatVND } from '../lib/vnTime';

function generateUUIDv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const [user, setUser] = useState<ClientUser | null>(null);
  const [lockExpiresAt] = useState<string>(() =>
    new Date(Date.now() + 10 * 60 * 1000).toISOString()
  );
  const [idempotencyKey] = useState<string>(() => generateUUIDv4());

  const [selectedMethod, setSelectedMethod] = useState<'PREPAID_WALLET' | 'ONLINE_GATEWAY'>('PREPAID_WALLET');
  const [onlineProvider, setOnlineProvider] = useState<'VNPAY' | 'MOMO'>('VNPAY');
  const [isExpired, setIsExpired] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successBooking, setSuccessBooking] = useState<any | null>(null);

  const roomId = String(router.query.roomId || 'r-01');
  const roomName = String(router.query.roomName || 'Meeting Room Alpha');
  const branchName = String(router.query.branchName || 'Chi nhánh Quận 1 (Tầng 12)');
  const slotId = String(router.query.slotId || 's-03');
  const startTime = String(router.query.startTime || '13:00');
  const endTime = String(router.query.endTime || '15:00');
  const durationHours = Number(router.query.durationHours || 2);
  const bookingDate = String(router.query.date || '');
  const totalAmount = Number(router.query.totalAmount || 700000);

  useEffect(() => {
    const current = CustomerAuth.getUser();
    if (!CustomerAuth.getToken() || !current) {
      router.replace(`/login?redirect=${encodeURIComponent(router.asPath)}`);
      return;
    }
    setUser(current);
  }, [router]);

  const walletBalance = user?.walletBalance || 0;
  const isWalletSufficient = walletBalance >= totalAmount;

  const handleConfirmPayment = async () => {
    if (isExpired) {
      setError('Thời gian giữ chỗ 10 phút đã kết thúc.');
      return;
    }
    if (selectedMethod === 'PREPAID_WALLET' && !isWalletSufficient) {
      setError('Số dư ví không đủ. Vui lòng chọn cổng thanh toán MoMo/VNPAY hoặc nạp thêm tiền vào ví.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const paymentMethod = selectedMethod === 'PREPAID_WALLET' ? 'PREPAID_WALLET' : onlineProvider;
      const res = await CustomerAuth.authFetch('/api/bookings', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          roomId,
          slotId,
          bookingDate,
          paymentMethod,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || 'Thanh toán không thành công.');
      } else {
        if (json.user) {
          CustomerAuth.updateUser(json.user);
          setUser(json.user);
        }
        setSuccessBooking(json.booking);
      }
    } catch {
      setError('Lỗi kết nối máy chủ. Giao dịch chưa được thực hiện.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Head>
        <title>Thanh Toán & Giữ Chỗ | Smart Meeting Room</title>
      </Head>
      <WebHeader />

      <main className="flex-1 max-w-3xl w-full mx-auto p-6 space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">Xác Nhận Giữ Chỗ & Thanh Toán</h1>

        <CountdownTimer lockExpiresAt={lockExpiresAt} onExpire={() => setIsExpired(true)} />

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-500/30 text-rose-800 text-xs">
            ⚠️ {error}
          </div>
        )}

        {/* Order Summary */}
        <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-slate-900">Thông Tin Đơn Đặt Phòng</h2>
          <div className="flex justify-between">
            <span className="text-slate-500">Phòng họp:</span>
            <span className="font-bold text-slate-900">{roomName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Chi nhánh:</span>
            <span className="text-slate-700">{branchName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Ngày & Khung giờ:</span>
            <span className="font-mono text-slate-900">
              {bookingDate} • {startTime} - {endTime} ({durationHours}h)
            </span>
          </div>
          <div className="flex justify-between pt-3 border-t border-slate-200 text-base">
            <span className="font-bold text-slate-900">Tổng thanh toán:</span>
            <span className="font-black text-emerald-700">{formatVND(totalAmount)}</span>
          </div>
        </div>

        {/* Payment Method Selection */}
        <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Phương Thức Thanh Toán An Toàn</h2>

          <button
            type="button"
            onClick={() => setSelectedMethod('PREPAID_WALLET')}
            className={`w-full text-left p-4 rounded-2xl border transition ${
              selectedMethod === 'PREPAID_WALLET'
                ? 'border-emerald-500 bg-emerald-50'
                : 'border-slate-200 bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-slate-900">💳 Ví Thành Viên (Prepaid Wallet)</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Số dư hiện tại:{' '}
                  <strong className={isWalletSufficient ? 'text-emerald-700' : 'text-rose-700'}>
                    {formatVND(walletBalance)}
                  </strong>
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-700">
                {selectedMethod === 'PREPAID_WALLET' ? '● Đã chọn' : '○ Chọn'}
              </span>
            </div>
            {!isWalletSufficient && (
              <div className="text-[11px] text-rose-700 mt-2">
                ⚠️ Số dư ví không đủ. Bạn có thể nạp thêm tại trang Tài khoản hoặc thanh toán trực tuyến.
              </div>
            )}
          </button>

          <div
            onClick={() => setSelectedMethod('ONLINE_GATEWAY')}
            className={`w-full text-left p-4 rounded-2xl border cursor-pointer transition ${
              selectedMethod === 'ONLINE_GATEWAY'
                ? 'border-emerald-500 bg-emerald-50'
                : 'border-slate-200 bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-slate-900">🏦 Cổng Thanh Toán Trực Tuyến</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  VNPAY QR, Ví MoMo API v3, Thẻ ATM / Visa / Mastercard
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-700">
                {selectedMethod === 'ONLINE_GATEWAY' ? '● Đã chọn' : '○ Chọn'}
              </span>
            </div>

            {selectedMethod === 'ONLINE_GATEWAY' && (
              <div className="flex gap-2 mt-3">
                {(['VNPAY', 'MOMO'] as const).map((prov) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOnlineProvider(prov);
                    }}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold border ${
                      onlineProvider === prov
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {prov === 'VNPAY' ? 'VNPAY Sandbox QR' : 'Ví MoMo API v3'}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-3 rounded-xl bg-blue-50 border border-sky-500/20 text-[11px] text-blue-800">
            🛡️ Bảo vệ giao dịch bởi <code>Idempotency-Key</code> ({idempotencyKey.slice(0, 8)}...) và cơ chế Saga Auto-Refund hoàn tiền 100% nếu phát sinh lỗi mạng.
          </div>

          <button
            type="button"
            disabled={isExpired || submitting || (selectedMethod === 'PREPAID_WALLET' && !isWalletSufficient)}
            onClick={handleConfirmPayment}
            className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-200 disabled:text-slate-500 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/20 transition"
          >
            {submitting ? 'Đang Xử Lý Giao Dịch...' : `Xác Nhận & Thanh Toán ${formatVND(totalAmount)}`}
          </button>
        </div>
      </main>

      {/* Success Modal */}
      {successBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 shadow-sm rounded-3xl p-6 max-w-md w-full text-center space-y-4">
            <div className="text-4xl text-emerald-700">✓</div>
            <h2 className="text-xl font-bold text-slate-900">Đặt Phòng Thành Công!</h2>
            <div className="font-mono text-sm font-bold text-blue-700">
              Mã đơn: {successBooking.bookingCode}
            </div>
            <QrCodeSvg value={successBooking.qrCodeToken} size={160} />
            <p className="text-xs text-slate-500">
              Mã QR Check-in và hóa đơn xác nhận đã được lưu vào mục Lịch sử đặt phòng và gửi tới email của bạn.
            </p>
            <div className="flex gap-2 pt-2">
              <Link
                href="/bookings"
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
              >
                Xem Lịch Sử & QR
              </Link>
              <Link
                href="/rooms"
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs"
              >
                Đặt Thêm Phòng
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

