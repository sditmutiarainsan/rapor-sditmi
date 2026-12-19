import React, { useState } from 'react';
import { ShieldCheck, Lock, Eye, EyeOff, ArrowLeft, ArrowRight } from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Button } from '../components/ui/Button';

export function AdminLoginPage() {
  const { data, loginAsSuperadmin, navigateRoute } = useRapor();
  const [passcode, setPasscode] = useState('');
  const [show, setShow] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    loginAsSuperadmin(passcode.trim());
  };

  return (
    <div className="min-h-screen bg-[#F6F6F2] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E5E8E3] shadow-soft overflow-hidden">
        {/* Top Solid Forest Banner */}
        <div className="bg-forest-800 p-6 text-white">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-white/80">
                Akses Khusus Administrator (`/admin`)
              </span>
              <h1 className="text-lg font-extrabold leading-tight mt-0.5">
                Superadmin E-Rapor
              </h1>
              <p className="text-xs text-white/85">{data.school.nama}</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label className="block text-xs font-bold text-navy-800 mb-1.5">
              Passcode Superadmin
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={show ? 'text' : 'password'}
                required
                autoFocus
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Masukkan passcode admin..."
                className="w-full pl-10 pr-10 py-2.5 text-sm border border-[#D7E4F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800"
              >
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mt-2">
              Gunakan passcode administrator sekolah yang telah dikonfigurasi oleh Superadmin.
            </p>
          </div>

          <div className="space-y-2.5">
            <Button type="submit" className="w-full" iconRight={ArrowRight}>
              Masuk ke Panel Superadmin
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              icon={ArrowLeft}
              onClick={() => navigateRoute('/')}
            >
              Kembali ke Laman Utama
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
