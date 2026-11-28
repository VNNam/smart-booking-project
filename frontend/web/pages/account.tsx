import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import WebHeader from '../components/WebHeader';
import QrCodeSvg from '../components/QrCodeSvg';
import { CustomerAuth, ClientUser } from '../lib/clientAuth';
import { formatVND, formatVnDateTime } from '../lib/vnTime';

interface BookingItem {
  id: string;
  bookingCode: string;
  roomName: string;
  branchName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  totalAmount: number;
  paymentMethod: string;
  status: string;
  qrCodeToken: string;
}

interface WalletTx {
  id: string;
  type: 'TOPUP' | 'PAYMENT' | 'REFUND';
  amount: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
}

export default function AccountPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'PROFILE' | 'BOOKINGS' | 'WALLET'>('PROFILE');
  const [user, setUser] = useState<ClientUser | null>(null);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [walletTxs, setWalletTxs] = useState<WalletTx[]>([]);
  const [loading, setLoading] = useState(true);

  // Form cập nhật thông tin cá nhân (Email, SĐT, Họ tên)
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Form đổi mật khẩu
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Nạp tiền ví
  const [topupProvider, setTopupProvider] = useState<'MOMO' | 'VNPAY'>('MOMO');
  const [topupMsg, setTopupMsg] = useState<string | null>(null);
  const [topupErr, setTopupErr] = useState<string | null>(null);
  const [gateways, setGateways] = useState<
    Record<string, { code: string; isEnabled: boolean; maintenanceMessage: string }>
  >({});

  // QR Modal
  const [qrBooking, setQrBooking] = useState<BookingItem | null>(null);

  const loadAccount = async () => {
    if (!CustomerAuth.getToken()) {
      router.replace('/login?redirect=/account');
      return;
    }
    try {
      const res = await CustomerAuth.authFetch('/api/account/profile');
      if (res.status === 401) {
        CustomerAuth.clearSession();
        router.replace('/login?redirect=/account');
        return;
      }
      const json = await res.json();
      if (res.ok && json.user) {
        setUser(json.user);
        setFullName(json.user.fullName);
        setEmail(json.user.email);
        setPhone(json.user.phone);
        setBookings(json.bookings || []);
        setWalletTxs(json.walletTxs || []);
        CustomerAuth.updateUser(json.user);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccount();
    fetch('/api/payment-gateways')
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.gateways)) {
          const map: Record<string, { code: string; isEnabled: boolean; maintenanceMessage: string }> = {};
          json.gateways.forEach((g: any) => {
            map[g.code] = g;
          });
          setGateways(map);
          if (map['MOMO']?.isEnabled === false && map['VNPAY']?.isEnabled !== false) {
            setTopupProvider('VNPAY');
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setSavingProfile(true);
    try {
      const res = await CustomerAuth.authFetch('/api/account/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, email, phone }),
      });
      const json = await res.json();
      if (!res.ok) {
        setProfileMsg({ type: 'err', text: json.message || 'Cập nhật thất bại.' });
      } else {
        setUser(json.user);
        CustomerAuth.updateUser(json.user);
        setProfileMsg({ type: 'ok', text: json.message });
      }
    } catch {
      setProfileMsg({ type: 'err', text: 'Lỗi kết nối máy chủ.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    try {
      const res = await CustomerAuth.authFetch('/api/account/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPwdMsg({ type: 'err', text: json.message });
      } else {
        setCurrentPassword('');
        setNewPassword('');
        setPwdMsg({ type: 'ok', text: json.message });
      }
    } catch {
      setPwdMsg({ type: 'err', text: 'Lỗi kết nối máy chủ.' });
    }
  };

  const handleTopup = async (amount: number) => {
    setTopupMsg(null);
    setTopupErr(null);
    const res = await CustomerAuth.authFetch('/api/account/wallet', {
      method: 'POST',
      body: JSON.stringify({ amount, provider: topupProvider }),
    });
    const json = await res.json();
    if (res.ok) {
      setUser(json.user);
      CustomerAuth.updateUser(json.user);
      setWalletTxs((prev) => [json.transaction, ...prev]);
      setTopupMsg(json.message);
    } else {
      setTopupErr(json.message || 'Không thể nạp tiền vào ví lúc này.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <WebHeader />
        <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
          Đang tải hồ sơ tài khoản...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Head>
        <title>Quản Lý Tài Khoản | Smart Meeting Room</title>
      </Head>
      <WebHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto p-6 space-y-6">
        {/* Profile Header Card */}
        {user && (
          <div className="bg-white border border-slate-200 shadow-sm rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-600 text-white font-black text-2xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
                {user.fullName.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h1 className="text-xl font-bold text-slate-900">{user.fullName}</h1>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-500/30">
                    ⭐ {user.tierLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  📧 {user.email} • 📱 {user.phone}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Số dư ví</div>
                <div className="text-sm font-bold text-emerald-700 mt-0.5">
                  {formatVND(user.walletBalance)}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Tổng đơn đặt</div>
                <div className="text-sm font-bold text-blue-700 mt-0.5">{bookings.length} đơn</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Hủy miễn phạt</div>
                <div className="text-sm font-bold text-amber-700 mt-0.5">
                  {Math.max(0, 2 - user.monthlyCancelCount)}/2 lượt
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 space-x-2 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('PROFILE')}
            className={`pb-3 px-4 transition ${
              activeTab === 'PROFILE'
                ? 'text-emerald-700 border-b-2 border-emerald-600 font-bold'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            👤 Thông Tin Cá Nhân & Bảo Mật
          </button>
          <button
            onClick={() => setActiveTab('BOOKINGS')}
            className={`pb-3 px-4 transition ${
              activeTab === 'BOOKINGS'
                ? 'text-emerald-700 border-b-2 border-emerald-600 font-bold'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            📅 Thông Tin Đã Booking ({bookings.length})
          </button>
          <button
            onClick={() => setActiveTab('WALLET')}
            className={`pb-3 px-4 transition ${
              activeTab === 'WALLET'
                ? 'text-emerald-700 border-b-2 border-emerald-600 font-bold'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            💳 Ví Thành Viên Trả Trước
          </button>
        </div>

        {/* TAB 1: THÔNG TIN CÁ NHÂN & ĐỔI MẬT KHẨU */}
        {activeTab === 'PROFILE' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">Cập Nhật Thông Tin Cá Nhân</h2>
              {profileMsg && (
                <div
                  className={`p-3 rounded-xl text-xs border ${
                    profileMsg.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-500/30 text-emerald-800'
                      : 'bg-rose-50 border-rose-500/30 text-rose-800'
                  }`}
                >
                  {profileMsg.text}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Địa chỉ Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Số điện thoại</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition"
              >
                {savingProfile ? 'Đang lưu...' : '💾 Lưu Thay Đổi Thông Tin'}
              </button>
            </form>

            <form
              onSubmit={handleChangePassword}
              className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">Đổi Mật Khẩu Bảo Mật</h2>
              {pwdMsg && (
                <div
                  className={`p-3 rounded-xl text-xs border ${
                    pwdMsg.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-500/30 text-emerald-800'
                      : 'bg-rose-50 border-rose-500/30 text-rose-800'
                  }`}
                >
                  {pwdMsg.text}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mật khẩu hiện tại</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mật khẩu mới (≥ 6 ký tự)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-emerald-700 font-bold text-xs transition"
              >
                🔒 Cập Nhật Mật Khẩu
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: THÔNG TIN ĐÃ BOOKING */}
        {activeTab === 'BOOKINGS' && (
          <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Danh Sách Phòng Đã Đặt</h2>
              <Link
                href="/rooms"
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                + Đặt Phòng Mới
              </Link>
            </div>
            {bookings.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">Bạn chưa có đơn đặt phòng nào.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="pb-3">Mã Đơn</th>
                      <th className="pb-3">Phòng Họp</th>
                      <th className="pb-3">Thời Gian</th>
                      <th className="pb-3">Thanh Toán</th>
                      <th className="pb-3">Trạng Thái</th>
                      <th className="pb-3 text-right">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {bookings.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50">
                        <td className="py-3 font-mono font-bold text-blue-700">{b.bookingCode}</td>
                        <td className="py-3">
                          <div className="font-semibold text-slate-900">{b.roomName}</div>
                          <div className="text-[10px] text-slate-500">{b.branchName}</div>
                        </td>
                        <td className="py-3 text-slate-700">
                          {formatVnDateTime(b.startTime)}
                        </td>
                        <td className="py-3 font-bold text-emerald-700">
                          {formatVND(b.totalAmount)}
                        </td>
                        <td className="py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              b.status === 'CONFIRMED'
                                ? 'bg-emerald-100 text-emerald-700'
                                : b.status === 'CANCELLED'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          {b.status === 'CONFIRMED' && (
                            <>
                              <button
                                onClick={() => setQrBooking(b)}
                                className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-sky-500/30 font-semibold"
                              >
                                📱 QR
                              </button>
                              <Link
                                href={`/bookings/${b.id}/cancel`}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-500/30 font-semibold"
                              >
                                Hủy
                              </Link>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: VÍ THÀNH VIÊN */}
        {activeTab === 'WALLET' && user && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Nạp Tiền Vào Ví Thành Viên</h2>
              <div className="text-3xl font-black text-emerald-700">{formatVND(user.walletBalance)}</div>
              {topupMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-500/30 text-emerald-800 text-xs">
                  🎉 {topupMsg}
                </div>
              )}
              {topupErr && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-500/30 text-rose-800 text-xs">
                  ⚠️ {topupErr}
                </div>
              )}
              {gateways['PREPAID_WALLET']?.isEnabled === false && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs">
                  🔴 Ví thành viên đang tạm ngưng: {gateways['PREPAID_WALLET']?.maintenanceMessage || 'Hệ thống đang bảo trì.'}
                </div>
              )}
              <div className="flex space-x-2 text-xs">
                {(['MOMO', 'VNPAY'] as const).map((p) => {
                  const enabled = gateways[p]?.isEnabled !== false;
                  return (
                    <button
                      key={p}
                      disabled={!enabled}
                      onClick={() => enabled && setTopupProvider(p)}
                      className={`flex-1 py-2 rounded-xl font-bold border transition ${
                        !enabled
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                          : topupProvider === p
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-emerald-400'
                      }`}
                    >
                      {p === 'MOMO' ? 'Ví MoMo' : 'VNPAY QR'}
                      {!enabled && ' (Đóng)'}
                    </button>
                  );
                })}
              </div>
              {(gateways['MOMO']?.isEnabled === false || gateways['VNPAY']?.isEnabled === false) && (
                <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 space-y-1">
                  {gateways['MOMO']?.isEnabled === false && (
                    <div>• <strong>MoMo:</strong> {gateways['MOMO']?.maintenanceMessage || 'Đang tạm ngưng.'}</div>
                  )}
                  {gateways['VNPAY']?.isEnabled === false && (
                    <div>• <strong>VNPAY:</strong> {gateways['VNPAY']?.maintenanceMessage || 'Đang tạm ngưng.'}</div>
                  )}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2">
                {[500000, 1000000, 2000000].map((amt) => {
                  const canTopup =
                    gateways['PREPAID_WALLET']?.isEnabled !== false &&
                    gateways[topupProvider]?.isEnabled !== false;
                  return (
                    <button
                      key={amt}
                      disabled={!canTopup}
                      onClick={() => handleTopup(amt)}
                      className="py-2.5 rounded-xl bg-slate-100 hover:bg-emerald-600 hover:text-white disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed text-xs font-bold transition"
                    >
                      +{amt / 1000}k
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-2 bg-white border border-slate-200 shadow-sm rounded-2xl p-6 space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Lịch Sử Biến Động Số Dư Ví</h2>
              <div className="divide-y divide-slate-200 text-xs">
                {walletTxs.map((tx) => (
                  <div key={tx.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-slate-900">{tx.description}</div>
                      <div className="text-[10px] text-slate-500">{formatVnDateTime(tx.createdAt)}</div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`font-bold ${
                          tx.amount >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {tx.amount >= 0 ? '+' : ''}
                        {formatVND(tx.amount)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Số dư: {formatVND(tx.balanceAfter)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* QR Modal */}
      {qrBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 shadow-sm rounded-3xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-base font-bold text-slate-900">Mã QR Check-in Phòng Họp</h3>
            <p className="text-xs text-slate-500">
              {qrBooking.roomName} • {qrBooking.bookingCode}
            </p>
            <QrCodeSvg value={qrBooking.qrCodeToken} size={180} />
            <div className="font-mono text-[11px] text-blue-700 bg-slate-100 py-1.5 px-3 rounded-lg">
              {qrBooking.qrCodeToken}
            </div>
            <button
              onClick={() => setQrBooking(null)}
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

