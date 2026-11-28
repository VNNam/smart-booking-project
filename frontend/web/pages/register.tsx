import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import WebHeader from '../components/WebHeader';
import { CustomerAuth } from '../lib/clientAuth';

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [uatOtpHint, setUatOtpHint] = useState<string | null>(null);
  const [timer, setTimer] = useState(120);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (step !== 2 || timer <= 0) return;
    const id = setInterval(() => setTimer((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(id);
  }, [step, timer]);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (password.length < 6) {
      setError('Mật khẩu phải có tối thiểu 6 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Xác nhận mật khẩu không khớp.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, phone }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || 'Không thể gửi mã OTP.');
      } else {
        setStep(2);
        setTimer(json.expiresInSeconds || 120);
        setInfo(json.message);
        if (json.uatPreviewOtp) {
          setUatOtpHint(json.uatPreviewOtp);
        }
      }
    } catch {
      setError('Lỗi kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, phone, password, otpCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || 'Đăng ký không thành công.');
      } else {
        CustomerAuth.setSession(json.accessToken, json.user);
        router.push('/account');
      }
    } catch {
      setError('Lỗi kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Head>
        <title>Đăng Ký Tài Khoản | Smart Meeting Room</title>
      </Head>
      <WebHeader />

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-2xl font-bold text-slate-900">Đăng Ký Hội Viên Mới</h1>
            <p className="text-xs text-slate-500">
              {step === 1
                ? 'Tạo tài khoản để đặt phòng họp nhanh, quản lý ví trả trước và nhận mã QR Check-in'
                : `Nhập mã OTP 6 chữ số đã gửi tới ${email}`}
            </p>
          </div>

          <div className="bg-white border border-slate-200 shadow-sm rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4">
            {/* Step indicator */}
            <div className="flex items-center justify-between text-xs font-semibold pb-2 border-b border-slate-200">
              <span className={step === 1 ? 'text-emerald-700' : 'text-slate-500'}>
                1. Thông tin tài khoản
              </span>
              <span className="text-slate-600">→</span>
              <span className={step === 2 ? 'text-emerald-700' : 'text-slate-500'}>
                2. Xác thực OTP
              </span>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-500/30 text-rose-800 text-xs">
                ⚠️ {error}
              </div>
            )}

            {info && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-500/30 text-emerald-800 text-xs space-y-1">
                <div>✅ {info}</div>
                {uatOtpHint && (
                  <div className="text-amber-800 font-mono">
                    [UAT Mail Outbox] Mã OTP của bạn: <strong>{uatOtpHint}</strong>
                  </div>
                )}
              </div>
            )}

            {step === 1 ? (
              <form onSubmit={handleRequestOtp} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Địa chỉ Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nguyenvana@company.com"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Số điện thoại *</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0912345678"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mật khẩu (≥ 6 ký tự) *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Xác nhận mật khẩu *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-emerald-500/20 transition"
                >
                  {loading ? 'Đang gửi mã OTP...' : 'TIẾP TỤC & NHẬN MÃ OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleCompleteRegister} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mã xác thực OTP (6 chữ số)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-center text-2xl font-mono font-bold tracking-[0.4em] text-emerald-700 focus:outline-none focus:border-emerald-500"
                  />
                  <p className="text-center text-xs text-slate-500 mt-2">
                    Mã có hiệu lực trong:{' '}
                    <span className="text-amber-700 font-bold font-mono">{timer}s</span>
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading || otpCode.length < 6}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm transition"
                >
                  {loading ? 'Đang xác thực...' : 'XÁC THỰC & HOÀN TẤT ĐĂNG KÝ'}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-slate-500 hover:text-slate-900"
                  >
                    ← Sửa thông tin
                  </button>
                  <button
                    type="button"
                    disabled={timer > 0 || loading}
                    onClick={handleRequestOtp}
                    className="text-emerald-700 hover:text-emerald-800 disabled:text-slate-600 font-semibold"
                  >
                    Gửi lại mã OTP
                  </button>
                </div>
              </form>
            )}
          </div>

          <p className="text-center text-xs text-slate-500">
            Đã có tài khoản?{' '}
            <Link href="/login" className="text-emerald-700 hover:text-emerald-800 font-bold">
              Đăng nhập ngay
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

