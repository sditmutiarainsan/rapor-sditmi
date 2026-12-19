/**
 * 05_MailService.gs — Layanan Email Kode Reset Password (OTP 6-Digit)
 */

function handleSendPasswordResetEmail_(body) {
  const targetEmail = String(body.email || '').trim().toLowerCase();
  if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
    return { ok: false, error: 'Alamat email pengguna tidak valid atau belum terdaftar.' };
  }
  const otpCode = String(Math.floor(100000 + Math.random() * 900000));
  const payloadReset = JSON.stringify({
    code: otpCode,
    expiresAt: Date.now() + 15 * 60 * 1000,
  });
  PropertiesService.getScriptProperties().setProperty('RESET_' + targetEmail, payloadReset);

  const schoolName = String(body.schoolName || 'SDIT Mutiara Insan');
  const userName = String(body.nama || 'Pengguna');
  const subject = '[E-Rapor ' + schoolName + '] Kode Reset Password Akun Anda';
  const plainBody =
    'Halo ' +
    userName +
    ',\n\nBerikut kode verifikasi untuk mereset password akun E-Rapor Anda:\n' +
    'KODE RESET: ' +
    otpCode +
    '\n\nKode ini berlaku selama 15 menit. Jika tidak meminta reset, abaikan email ini.';
  const htmlBody =
    '<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">' +
    '<h2 style="color:#14261C;margin-top:0;">Reset Password E-Rapor ' +
    sanitizePdfHtml(schoolName) +
    '</h2>' +
    '<p>Halo <b>' +
    sanitizePdfHtml(userName) +
    '</b>,</p>' +
    '<p>Gunakan kode verifikasi berikut untuk mengatur ulang password akun Anda:</p>' +
    '<div style="font-size:26px;font-weight:800;letter-spacing:6px;background:#EFF4EE;color:#14261C;padding:14px 20px;border-radius:10px;text-align:center;margin:16px 0;">' +
    otpCode +
    '</div>' +
    '<p style="font-size:12px;color:#475569;">Kode berlaku 15 menit. Hubungi Admin Sekolah atau Wali Kelas bila membutuhkan bantuan.</p>' +
    '</div>';

  MailApp.sendEmail({
    to: targetEmail,
    subject: subject,
    body: plainBody,
    htmlBody: htmlBody,
  });

  return {
    ok: true,
    message: 'Kode reset password dikirim ke email ' + targetEmail,
  };
}

function handleVerifyResetCode_(body) {
  const targetEmail = String(body.email || '').trim().toLowerCase();
  const inputCode = String(body.code || '').trim();
  const raw = PropertiesService.getScriptProperties().getProperty('RESET_' + targetEmail);
  if (!raw) {
    return { ok: false, error: 'Kode reset tidak ditemukan atau sudah digunakan.' };
  }
  const parsed = JSON.parse(raw);
  if (Date.now() > Number(parsed.expiresAt || 0)) {
    PropertiesService.getScriptProperties().deleteProperty('RESET_' + targetEmail);
    return { ok: false, error: 'Kode reset sudah kedaluwarsa (>15 menit). Kirim ulang kode baru.' };
  }
  if (String(parsed.code) !== inputCode) {
    return { ok: false, error: 'Kode verifikasi tidak cocok.' };
  }
  PropertiesService.getScriptProperties().deleteProperty('RESET_' + targetEmail);
  return { ok: true, message: 'Kode reset valid.' };
}
