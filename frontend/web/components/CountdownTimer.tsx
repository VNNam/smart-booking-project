import React, { useEffect, useState } from 'react';

interface CountdownTimerProps {
  lockExpiresAt: string;
  onExpire: () => void;
}

export default function CountdownTimer({ lockExpiresAt, onExpire }: CountdownTimerProps) {
  const [remainingSec, setRemainingSec] = useState<number>(() => {
    const diff = Math.floor((new Date(lockExpiresAt).getTime() - Date.now()) / 1000);
    return Math.max(0, diff);
  });

  useEffect(() => {
    if (remainingSec <= 0) {
      onExpire();
      return;
    }
    const timer = setInterval(() => {
      const diff = Math.floor((new Date(lockExpiresAt).getTime() - Date.now()) / 1000);
      if (diff <= 0) {
        setRemainingSec(0);
        clearInterval(timer);
        onExpire();
      } else {
        setRemainingSec(diff);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [lockExpiresAt, onExpire, remainingSec]);

  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');
  const isUrgent = remainingSec <= 120;

  return (
    <div
      className={`rounded-2xl p-4 border flex items-center justify-between shadow-sm ${
        isUrgent
          ? 'bg-rose-50 border-rose-200 text-rose-800'
          : 'bg-amber-50 border-amber-200 text-amber-900'
      }`}
    >
      <div>
        <div className="text-xs font-bold uppercase tracking-wider">
          ⏳ Thời Gian Giữ Chỗ Phòng Họp (Lock 10 Phút)
        </div>
        <div className="text-xs text-slate-600 mt-0.5">
          {remainingSec > 0
            ? 'Vui lòng hoàn tất thanh toán trước khi hết giờ để không bị nhả phòng.'
            : 'Thời gian giữ chỗ đã hết hạn.'}
        </div>
      </div>
      <div className="text-2xl font-black font-mono tracking-wider px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-900 shadow-sm">
        {mins}:{secs}
      </div>
    </div>
  );
}
