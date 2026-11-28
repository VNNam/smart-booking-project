/**
 * E2E HTTP Verification Script cho Customer Web App (frontend/web)
 * Kiểm thử toàn trình:
 * 1. Đăng ký tài khoản (OTP -> Register)
 * 2. Đăng nhập bằng Email / SĐT
 * 3. Quên mật khẩu gửi token qua Email -> Đọc Mail Outbox -> Đặt lại mật khẩu -> Đăng nhập lại bằng MK mới
 * 4. Cập nhật thông tin tài khoản (Họ tên, Email, SĐT)
 * 5. Nạp tiền vào Ví thành viên
 * 6. Tìm phòng -> Xem chi tiết phòng -> Đặt phòng trừ Ví (có Idempotency-Key)
 * 7. Xem Lịch sử đặt phòng -> Hủy phòng hoàn tiền phân tầng về Ví
 */

const BASE = 'http://127.0.0.1:3001';

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
  console.log(`  ✓ ${msg}`);
}

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function run() {
  const uniq = Date.now().toString().slice(-6);
  const testEmail = `uat_${uniq}@smartbooking.vn`;
  const testPhone = `0912${uniq}`;
  const updatedEmail = `uat_new_${uniq}@smartbooking.vn`;
  const updatedPhone = `0988${uniq}`;

  console.log('=== E2E TEST: SMART BOOKING CUSTOMER WEB APP ===');

  // 1. OTP + Register
  const otpRes = await req('/api/auth/otp', {
    method: 'POST',
    body: JSON.stringify({ fullName: 'Trần Khách Hàng', email: testEmail, phone: testPhone }),
  });
  assert(otpRes.status === 200 && otpRes.json.uatPreviewOtp, '1. Gửi OTP đăng ký thành công');

  const regRes = await req('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Trần Khách Hàng',
      email: testEmail,
      phone: testPhone,
      password: 'OldPassword@123',
      otpCode: otpRes.json.uatPreviewOtp,
    }),
  });
  assert(regRes.status === 201 && regRes.json.accessToken, '2. Đăng ký tài khoản & khởi tạo ví thành công');

  // 2. Forgot Password -> Mail Outbox -> Reset Password
  const forgotRes = await req('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email: testEmail }),
  });
  assert(forgotRes.status === 200, '3. Yêu cầu quên mật khẩu gửi token qua email thành công');

  const outboxRes = await req(`/api/auth/mail-outbox?email=${encodeURIComponent(testEmail)}`);
  const resetMail = (outboxRes.json.data || []).find((m) => m.type === 'PASSWORD_RESET');
  assert(resetMail && resetMail.resetToken && resetMail.resetLink, '4. Email chứa Reset Token 256-bit và Reset Link đã được phát hành');

  const resetRes = await req('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({
      email: testEmail,
      token: resetMail.resetToken,
      newPassword: 'NewPassword@456',
    }),
  });
  assert(resetRes.status === 200, '5. Đặt lại mật khẩu mới bằng token email thành công');

  // Kiểm tra one-time use (dùng lại token phải bị chặn)
  const replayReset = await req('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({
      email: testEmail,
      token: resetMail.resetToken,
      newPassword: 'AnotherPassword@789',
    }),
  });
  assert(replayReset.status === 400, '6. Chặn dùng lại Reset Token lần thứ 2 (One-time use)');

  // 3. Login bằng mật khẩu mới
  const loginRes = await req('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: testEmail, password: 'NewPassword@456' }),
  });
  assert(loginRes.status === 200 && loginRes.json.accessToken, '7. Đăng nhập lại thành công với mật khẩu mới');
  const token = loginRes.json.accessToken;
  const authHeaders = { Authorization: `Bearer ${token}` };

  // 4. Cập nhật thông tin tài khoản (Email, SĐT)
  const updRes = await req('/api/account/profile', {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({
      fullName: 'Trần Khách Hàng VIP',
      email: updatedEmail,
      phone: updatedPhone,
    }),
  });
  assert(
    updRes.status === 200 && updRes.json.user.email === updatedEmail && updRes.json.user.phone === updatedPhone,
    '8. Cập nhật thông tin cá nhân (Họ tên, Email, SĐT) thành công'
  );

  // 5. Nạp tiền ví thành viên
  const topupRes = await req('/api/account/wallet', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ amount: 2000000, provider: 'MOMO' }),
  });
  assert(topupRes.status === 200 && topupRes.json.user.walletBalance === 2000000, '9. Nạp 2.000.000đ vào ví thành viên thành công');

  // 6. Tra cứu phòng & Đặt phòng có Idempotency-Key (ngày tương lai cách > 24h)
  const roomsRes = await req('/api/rooms?minCapacity=8&projector=true');
  assert(roomsRes.status === 200 && roomsRes.json.data.length >= 2, '10. Tra cứu & lọc phòng họp theo sức chứa + máy chiếu thành công');

  const futureDate = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const idemKey = `idem-e2e-${uniq}`;
  const bookRes = await req('/api/bookings', {
    method: 'POST',
    headers: { ...authHeaders, 'Idempotency-Key': idemKey },
    body: JSON.stringify({
      roomId: 'r-01',
      slotId: 's-03',
      bookingDate: futureDate,
      paymentMethod: 'PREPAID_WALLET',
    }),
  });
  assert(bookRes.status === 201 && bookRes.json.booking.qrCodeToken, '11. Đặt phòng trừ ví thành công & sinh mã QR Check-in');
  const bookingId = bookRes.json.booking.id;
  const paidAmt = bookRes.json.booking.totalAmount;

  // Replay với cùng Idempotency-Key không trừ tiền 2 lần
  const replayBook = await req('/api/bookings', {
    method: 'POST',
    headers: { ...authHeaders, 'Idempotency-Key': idemKey },
    body: JSON.stringify({
      roomId: 'r-01',
      slotId: 's-03',
      bookingDate: futureDate,
      paymentMethod: 'PREPAID_WALLET',
    }),
  });
  assert(replayBook.status === 200 && replayBook.json.idempotentReplay === true, '12. Chống đặt trùng với Idempotency-Key hoạt động chính xác');

  // 7. Hủy phòng (> 24h -> hoàn 100% về ví)
  const cancelRes = await req(`/api/bookings/${bookingId}/cancel`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ reason: 'Thay đổi lịch họp với đối tác' }),
  });
  assert(
    cancelRes.status === 200 &&
      cancelRes.json.calculation.refundPct === 100 &&
      cancelRes.json.calculation.refundAmount === paidAmt &&
      cancelRes.json.user.walletBalance === 2000000,
    '13. Hủy phòng trước >=24h hoàn 100% tiền về ví thành viên'
  );

  // 8. Kiểm tra Healthcheck & OWASP Security Headers
  const healthRes = await fetch(`${BASE}/api/health`);
  const healthJson = await healthRes.json();
  assert(
    healthRes.status === 200 &&
      healthJson.status === 'ok' &&
      healthRes.headers.get('x-frame-options') === 'DENY' &&
      healthRes.headers.get('x-content-type-options') === 'nosniff',
    '14. /api/health trả 200 OK kèm đầy đủ OWASP Security Headers (X-Frame-Options, nosniff)'
  );

  // 9. Kiểm tra SSR HTML các trang chính trả về HTTP 200
  for (const pagePath of ['/', '/rooms', '/login', '/register', '/forgot-password', '/reset-password', '/account', '/bookings']) {
    const pageRes = await fetch(`${BASE}${pagePath}`);
    assert(pageRes.status === 200, `15. Trang ${pagePath} render HTTP 200 OK`);
  }

  console.log('=== ALL E2E CHECKS PASSED 100% ===');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

