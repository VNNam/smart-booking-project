import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import WebHeader from '../components/WebHeader';
import { CustomerAuth } from '../lib/clientAuth';

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('member@smartbooking.vn');
  const [password, setPassword] = useState('Member@123456');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || 'Đăng nhập thất bại.');
      } else {
        CustomerAuth.setSession(json.accessToken, json.user);
        const redirect = typeof router.query.redirect === 'string' ? router.query.redirect : '/rooms';
        router.push(redirect);
      }
    } catch {
      setError('Không thể kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Head>
        <title>Đăng Nhập | Smart Meeting Room</title>
      </Head>
      <WebHeader />

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-600 text-white font-black text-2xl flex items-center justify-center shadow-lg shadow-emerald-500/25">
              SB
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Đăng Nhập Hội Viên</h1>
            <p className="text-xs text-slate-500">
              Đặt phòng họp thông minh, quản lý ví trả trước và lịch họp mọi lúc mọi nơi
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 shadow-sm rounded-3xl p-6 sm:p-8 space-y-4 shadow-2xl"
          >
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-500/30 text-rose-800 text-xs font-medium">
                ⚠️ {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email hoặc Số điện thoại
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="member@smartbooking.vn hoặc 0901234567"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">Mật khẩu</label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-emerald-700 hover:text-emerald-800 font-medium"
                >
                  Quên mật khẩu?
                </Link>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-emerald-500/20 transition"
            >
              {loading ? 'Đang đăng nhập...' : 'ĐĂNG NHẬP'}
            </button>

            <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-500 space-y-1">
              <div className="font-semibold text-slate-700">Tài khoản Demo UAT có sẵn:</div>
              <div>
                Email: <code className="text-emerald-700">member@smartbooking.vn</code> • SĐT:{' '}
                <code className="text-emerald-700">0901234567</code>
              </div>
              <div>
                Mật khẩu: <code className="text-emerald-700">Member@123456</code> (Ví: 5.000.000đ)
              </div>
            </div>
          </form>

          <p className="text-center text-xs text-slate-500">
            Chưa có tài khoản hội viên?{' '}
            <Link href="/register" className="text-emerald-700 hover:text-emerald-800 font-bold">
              Đăng ký ngay →
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

