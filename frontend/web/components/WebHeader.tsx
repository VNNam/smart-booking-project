import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { CustomerAuth, ClientUser } from '../lib/clientAuth';
import { formatVND } from '../lib/vnTime';

export default function WebHeader() {
  const router = useRouter();
  const [user, setUser] = useState<ClientUser | null>(null);

  useEffect(() => {
    setUser(CustomerAuth.getUser());
    return CustomerAuth.subscribe(() => {
      setUser(CustomerAuth.getUser());
    });
  }, []);

  const handleLogout = () => {
    CustomerAuth.clearSession();
    router.push('/login');
  };

  const navItems = [
    { href: '/rooms', label: '🏢 Tìm phòng' },
    { href: '/bookings', label: '📅 Lịch đặt & QR' },
    { href: '/account', label: '👤 Tài khoản' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center space-x-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-black text-base flex items-center justify-center shadow-md shadow-emerald-600/20 group-hover:bg-emerald-700 transition">
            SB
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 leading-tight">Smart Meeting Room</div>
            <div className="text-[10px] text-emerald-700 font-semibold">Không Gian Họp Thông Minh</div>
          </div>
        </Link>

        <nav className="hidden md:flex items-center space-x-1">
          {navItems.map((item) => {
            const active =
              router.pathname === item.href ||
              (item.href !== '/' && router.pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center space-x-2.5">
          {user ? (
            <>
              <Link
                href="/account"
                className="hidden sm:flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-emerald-300 transition"
              >
                <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center">
                  {user.fullName.charAt(0).toUpperCase()}
                </span>
                <div className="text-left leading-tight">
                  <div className="text-xs font-bold text-slate-900 max-w-[130px] truncate">
                    {user.fullName}
                  </div>
                  <div className="text-[10px] text-emerald-700 font-mono font-semibold">
                    {formatVND(user.walletBalance)}
                  </div>
                </div>
              </Link>
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 border border-slate-200 text-xs font-semibold text-slate-600 transition"
              >
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-700 transition"
              >
                Đăng nhập
              </Link>
              <Link
                href="/register"
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
              >
                Đăng ký
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile Bottom Quick Nav */}
      <div className="md:hidden flex border-t border-slate-200 bg-white px-2 py-1.5 justify-around text-[11px]">
        {navItems.map((item) => {
          const active = router.pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3 py-1 rounded-lg font-semibold ${
                active ? 'text-emerald-700 bg-emerald-50' : 'text-slate-600'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
