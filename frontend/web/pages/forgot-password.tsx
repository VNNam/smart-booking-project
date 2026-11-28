import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import WebHeader from '../components/WebHeader';

interface OutboxMail {
  id: string;
  to: string;
  subject: string;
  resetToken?: string;
  resetLink?: string;
  deliveryMode: string;
  sentAt: string;
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('member@smartbooking.vn');
  const [loading, setLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [deliveryMode, setDeliveryMode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outboxMails, setOutboxMails] = useState<OutboxMail[]>([]);
  const [showOutbox, setShowOutbox] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSentMessage(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || 'Không thể gửi yêu cầu.');
      } else {
        setSentMessage(json.message);
        setDeliveryMode(json.deliveryMode || 'UAT_OUTBOX_SIMULATOR');
      }
    } catch {
      setError('Lỗi kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenOutbox = async () => {
    try {
      const res = await fetch(`/api/auth/mail-outbox?email=${encodeURIComponent(email.trim())}`);
      const json = await res.json();
      if (res.ok && Array.isArray(json.data)) {
        setOutboxMails(json.data);
        setShowOutbox(true);
      }
    } catch {}
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Head>
        <title>Quên Mật Khẩu | Smart Meeting Room</title>
      </Head>
      <WebHeader />

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-lg space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-2xl font-bold text-slate-900">Khôi Phục Mật Khẩu Qua Email</h1>
            <p className="text-xs text-slate-500">
              Nhập địa chỉ email đã đăng ký. Hệ thống sẽ gửi đường dẫn kèm mã token bảo mật (hiệu lực 15 phút).
            </p>
          </div>

          <div className="bg-white border border-slate-200 shadow-sm rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-500/30 text-rose-800 text-xs">
                ⚠️ {error}
              </div>
            )}

            {sentMessage ? (
              <div className="space-y-4 text-center py-2">
                <div className="text-4xl">📩</div>
                <h2 className="text-base font-bold text-emerald-700">Đã Gửi Token Khôi Phục Qua Email!</h2>
                <p className="text-xs text-slate-700 leading-relaxed">{sentMessage}</p>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500">
                  Chế độ gửi email hiện tại:{' '}
                  <span className="text-blue-700 font-bold">
                    {deliveryMode === 'SMTP' ? 'SMTP Mail Server thật' : 'UAT Mail Outbox Simulator'}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleOpenOutbox}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-blue-50 hover:bg-sky-500/30 border border-sky-500/40 text-blue-800 text-xs font-bold transition"
                  >
                    📬 Mở Hộp Thư Test UAT (Lấy Token)
                  </button>
                  <Link
                    href={`/reset-password?email=${encodeURIComponent(email)}`}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition text-center"
                  >
                    Nhập Token Đặt Lại MK →
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Địa chỉ Email đăng ký *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-emerald-500/20 transition"
                >
                  {loading ? 'Đang tạo token & gửi email...' : 'GỬI TOKEN KHÔI PHỤC QUA EMAIL'}
                </button>
              </form>
            )}

            {/* Hộp thư ảo UAT để kiểm thử nhận token khi chưa cấu hình SMTP */}
            {showOutbox && (
              <div className="mt-4 pt-4 border-t border-slate-200 space-y-3 text-left">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-700">
                    📬 Hộp Thư UAT Simulator ({email})
                  </span>
                  <button
                    onClick={() => setShowOutbox(false)}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    Đóng ✕
                  </button>
                </div>
                {outboxMails.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Chưa có email nào gửi tới địa chỉ này (hoặc email chưa đăng ký tài khoản).
                  </p>
                ) : (
                  outboxMails.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
                    >
                      <div className="font-bold text-slate-900">{m.subject}</div>
                      <div className="text-[11px] text-slate-500">
                        Gửi lúc: {new Date(m.sentAt).toLocaleString('vi-VN')}
                      </div>
                      {m.resetToken && (
                        <div className="bg-white p-2 rounded-lg font-mono text-[11px] text-blue-700 break-all">
                          Token: {m.resetToken}
                        </div>
                      )}
                      {m.resetLink && (
                        <Link
                          href={`/reset-password?token=${encodeURIComponent(m.resetToken || '')}&email=${encodeURIComponent(m.to)}`}
                          className="inline-block px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-400 transition"
                        >
                          🔗 Mở Đường Dẫn Đặt Lại Mật Khẩu →
                        </Link>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <p className="text-center text-xs text-slate-500">
            <Link href="/login" className="text-slate-700 hover:text-emerald-700">
              ← Quay lại Đăng nhập
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

