import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
}

/**
 * Sinh mã QR Check-in chuẩn quốc tế ISO/IEC 18004 (thư viện `qrcode`)
 * với mức sửa lỗi M (15%), quiet zone chuẩn (margin: 3) và độ tương phản tuyệt đối đen/trắng
 * để mọi camera điện thoại (iOS, Android, Zalo, máy quét lễ tân) quét được ngay lập tức.
 */
export default function QrCodeSvg({ value, size = 200 }: QrCodeSvgProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    if (!value) return;

    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) {
          setDataUrl(url);
          setError(false);
        }
      })
      .catch(() => {
        if (active) setError(true);
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (error) {
    return (
      <div className="inline-flex items-center justify-center bg-white text-rose-600 text-xs font-semibold p-4 rounded-2xl">
        Không thể tạo mã QR
      </div>
    );
  }

  return (
    <div className="inline-block bg-white p-3 rounded-2xl shadow-lg">
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`QR Check-in ${value}`}
          width={size}
          height={size}
          style={{ imageRendering: 'pixelated', display: 'block' }}
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="flex items-center justify-center text-slate-400 text-xs"
        >
          Đang tạo QR...
        </div>
      )}
    </div>
  );
}
