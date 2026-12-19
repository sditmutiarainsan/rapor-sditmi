import React, { useState } from 'react';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  Mail,
  KeyRound,
  X,
  GraduationCap,
  Send,
  CheckCircle2,
} from 'lucide-react';
import { useRapor } from '../../context/RaporContext';

/**
 * Split-card Login & Forgot Password UI:
 * - Left image panel inherits photo from Admin Landing Page settings (heroImageUrl / loginImageUrl)
 * - Right panel inherits canvas/accent colors from Admin theme settings
 * - Supports Guru, Kepala Sekolah, and Orang Tua / Siswa login via username or email + password
 * - Includes show/hide password toggle and email OTP Forgot Password flow
 */
export function UserLoginSplitCard({ onClose, onSuccess }) {
  const {
    data,
    authenticateUserWithPassword,
    requestForgotPassword,
    confirmForgotPasswordReset,
    navigateRoute,
  } = useRapor();

  const { school } = data;
  const landing = school?.landingSettings || {};
  const loginPhoto = landing.loginImageUrl || landing.heroImageUrl || '';

  const [mode, setMode] = useState('login'); // 'login' | 'forgot'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot password states
  const [forgotStep, setForgotStep] = useState('request'); // 'request' | 'verify'
  const [resetEmail, setResetEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    const res = authenticateUserWithPassword(identifier, password);
    if (res.ok) {
      onSuccess?.(res.user);
      onClose?.();
    }
  };

  const handleRequestEmailCode = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const res = await requestForgotPassword(identifier);
    setBusy(false);
    if (res.ok) {
      setResetEmail(res.email);
      setForgotStep('verify');
    }
  };

  const handleVerifyReset = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const ok = await confirmForgotPasswordReset({
      email: resetEmail || identifier,
      code: otpCode,
      newPassword,
    });
    setBusy(false);
    if (ok) {
      setMode('login');
      setForgotStep('request');
      setPassword('');
      setOtpCode('');
      setNewPassword('');
    }
  };

  return (
    <div className="relative w-full max-w-3xl mx-auto rounded-2xl overflow-hidden shadow-2xl border border-black/10 grid grid-cols-1 md:grid-cols-12 bg-white">
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup Login"
          className="absolute top-3 right-3 z-20 p-2 rounded-full bg-white/90 text-slate-600 hover:text-navy-800 border border-slate-200 shadow-sm transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* Left Photo Panel — Inherits from Landing Page / Admin Setting */}
      <div
        style={{ backgroundColor: 'var(--theme-sidebar)' }}
        className="relative md:col-span-5 min-h-[200px] md:min-h-[430px] flex flex-col items-center justify-center p-6 text-white overflow-hidden"
      >
        {loginPhoto && (
          <img
            src={loginPhoto}
            alt={school.nama}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div
          style={{ backgroundColor: 'var(--theme-sidebar)', opacity: loginPhoto ? 0.62 : 1 }}
          className="absolute inset-0"
        />

        <div className="relative z-10 flex flex-col items-center text-center space-y-3">
          <div className="w-20 h-20 rounded-full border-2 border-white/80 bg-white/15 backdrop-blur-sm flex items-center justify-center overflow-hidden p-2">
            {school.logoUrl ? (
              <img
                src={school.logoUrl}
                alt="Logo Sekolah"
                className="w-14 h-14 object-contain"
              />
            ) : (
              <GraduationCap className="w-10 h-10 text-white" />
            )}
          </div>
          <div>
            <h3 className="text-base font-extrabold tracking-tight text-white">{school.nama}</h3>
            <p className="text-[11px] text-white/85 mt-0.5">
              Portal Guru, Kepala Sekolah &amp; Orang Tua
            </p>
          </div>
        </div>
      </div>

      {/* Right Form Panel — Inherits Admin Canvas & Accent Theme */}
      <div
        style={{ backgroundColor: 'var(--theme-canvas)' }}
        className="md:col-span-7 p-6 sm:p-9 flex flex-col justify-center"
      >
        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="text-center md:text-left pb-1">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-800 tracking-tight">
                Welcome !
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Masuk menggunakan Username atau Email &amp; Password akun Anda.
              </p>
            </div>

            <div className="space-y-3">
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoFocus
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="@username atau email"
                  className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-[#DCE5D9] rounded-xl text-navy-800 focus:outline-none focus:ring-2 focus:ring-primary-500/25"
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full pl-10 pr-11 py-3 text-sm bg-white border border-[#DCE5D9] rounded-xl text-navy-800 focus:outline-none focus:ring-2 focus:ring-primary-500/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  title={showPassword ? 'Sembunyikan Password' : 'Lihat Password'}
                  aria-label={showPassword ? 'Sembunyikan Password' : 'Lihat Password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-navy-800"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setForgotStep('request');
                }}
                className="text-xs font-semibold text-slate-600 hover:text-navy-800 hover:underline"
              >
                Forgot Password ?
              </button>

              <button
                type="submit"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-fg)',
                }}
                className="px-7 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold uppercase tracking-wider shadow-sm hover:brightness-95 transition-all"
              >
                LOGIN
              </button>
            </div>

            <div className="pt-3 border-t border-black/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>Login Administrator?</span>
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  navigateRoute('/admin');
                }}
                className="font-bold text-navy-800 hover:underline"
              >
                Masuk via /admin →
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-navy-800 mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Login
              </button>
              <h2 className="text-xl font-extrabold text-navy-800">Reset Password via Email</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Masukkan username atau email terdaftar untuk menerima kode verifikasi 6-digit ke email Anda.
              </p>
            </div>

            {forgotStep === 'request' ? (
              <form onSubmit={handleRequestEmailCode} className="space-y-3">
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Username atau email terdaftar..."
                    className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-[#DCE5D9] rounded-xl text-navy-800"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setForgotStep('verify')}
                    className="text-[11px] font-bold text-cobalt-700 hover:underline"
                  >
                    Sudah punya kode?
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    style={{
                      backgroundColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent-fg)',
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-extrabold shadow-sm hover:brightness-95 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {busy ? 'Mengirim Email...' : 'Kirim Kode Reset'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyReset} className="space-y-3">
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="Email akun Anda..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCE5D9] rounded-xl"
                />
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Kode OTP 6-digit dari email..."
                    className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-white border border-[#DCE5D9] rounded-xl"
                  />
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Password Baru (min. 4 karakter)"
                    className="w-full pl-10 pr-11 py-2.5 text-sm bg-white border border-[#DCE5D9] rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-navy-800"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setForgotStep('request')}
                    className="text-xs font-bold text-slate-500 hover:underline"
                  >
                    Kirim ulang kode
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    style={{
                      backgroundColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent-fg)',
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-extrabold shadow-sm hover:brightness-95"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {busy ? 'Menyimpan...' : 'Simpan Password Baru'}
                  </button>
                </div>
              </form>
            )}

            <p className="text-[11px] text-slate-500 bg-white/80 p-2.5 rounded-xl border border-black/5">
              Tidak punya akses email? Hubungi <b>Admin Sekolah</b> atau <b>Wali Kelas</b> (untuk akun Orang Tua) guna reset password manual.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function UserLoginModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
      <UserLoginSplitCard onClose={onClose} />
    </div>
  );
}
