import React, { useState } from 'react';
import { Lock, Unlock, Sliders, FlaskConical, Users, CheckCircle2, Eye, EyeOff, Copy, ShieldCheck } from 'lucide-react';
import { useRapor } from '../../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { createDefaultPointsConfig, DEFAULT_SOAL_TYPES } from '../../utils/anabutCalculations';

/**
 * Superadmin panel to bulk-lock Bobot Penilaian & Poin/Skala Anabut for all teachers,
 * while granting selective exemptions (access) to specific teachers.
 */
export function GovernanceLocksPanel() {
  const {
    data,
    updateGovernanceLocks,
    applyDefaultBobotToAllSubjects,
    applyDefaultAnabutPointsToAllSessions,
    addToast,
  } = useRapor();

  const locks = data.governanceLocks || {};
  const lockBobotAll = Boolean(locks.lockBobotAll);
  const unlockedBobot = locks.unlockedBobotTeachers || [];
  const lockAnabutAll = Boolean(locks.lockAnabutAll);
  const unlockedAnabut = locks.unlockedAnabutTeachers || [];
  const showAnabutInSidebar = locks.showAnabutInSidebar !== false;
  const requireLoginPin = Boolean(locks.requireLoginPin);
  const defaultTeacherPin = locks.defaultTeacherPin || '123456';

  const teachers = data.users.filter(
    (u) => u.role === 'wali_kelas' || u.role === 'guru_mapel'
  );

  const [stdBobot, setStdBobot] = useState({ formatif: 60, sts: 20, sas: 20 });
  const [stdIncFmt, setStdIncFmt] = useState(true);
  const [stdBobotTp, setStdBobotTp] = useState({ formatif: 50, sumatif: 50 });

  const [stdPoints, setStdPoints] = useState(
    locks.defaultAnabutPoints || createDefaultPointsConfig()
  );
  const [stdScale, setStdScale] = useState(
    locks.defaultAnabutScale || { useScale: true, scaleMin: 65, scaleMax: 100 }
  );

  const toggleTeacherAccess = (field, teacherId) => {
    const cur = locks[field] || [];
    const next = cur.includes(teacherId)
      ? cur.filter((id) => id !== teacherId)
      : [...cur, teacherId];
    updateGovernanceLocks({ [field]: next });
  };

  return (
    <Card>
      <CardHeader className="flex-col sm:flex-row sm:items-center">
        <CardTitle
          icon={Lock}
          subtitle="Kunci pengaturan bobot penilaian & poin Anabut secara massal untuk semua guru, atau beri akses khusus ke guru tertentu"
        >
          Kunci Massal Bobot &amp; Poin Anabut (Akses Guru)
        </CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={lockBobotAll ? 'amber' : 'emerald'}>
            Bobot: {lockBobotAll ? 'Terkunci Massal' : 'Bebas'}
          </Badge>
          <Badge variant={lockAnabutAll ? 'amber' : 'emerald'}>
            Anabut: {lockAnabutAll ? 'Terkunci Massal' : 'Bebas'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Pengaturan Tampil/Sembunyi Menu /anabut di Sidebar */}
        <div className="p-4 rounded-2xl border border-[#EAE1CF] bg-pastel-cream flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-extrabold text-navy-800">
                Tampilan Menu Dapur Soal (/anabut) di Sidebar
              </h4>
              <Badge variant={showAnabutInSidebar ? 'emerald' : 'amber'}>
                {showAnabutInSidebar ? 'Tampil di Sidebar' : 'Disembunyikan (Fokus Link)'}
              </Badge>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Jika disembunyikan, menu <b>Dapur Soal (/anabut)</b> tidak tampil di sidebar agar guru fokus mengakses langsung melalui tautan SSO{' '}
              <code className="px-1.5 py-0.5 rounded bg-white border border-[#E2E4DE] font-bold text-navy-800">
                /anabut
              </code>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}/anabut`;
                navigator.clipboard?.writeText(url);
                addToast(`Link langsung ${url} disalin ke clipboard.`, 'info');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-cobalt-700 border border-[#D7E4F0] hover:bg-[#EFF5FB] transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              Salin Link /anabut
            </button>
            <button
              type="button"
              onClick={() => {
                const nextVal = !showAnabutInSidebar;
                updateGovernanceLocks({ showAnabutInSidebar: nextVal });
                addToast(
                  nextVal
                    ? 'Menu Dapur Soal (/anabut) ditampilkan kembali di sidebar.'
                    : 'Menu /anabut disembunyikan dari sidebar; akses tetap aktif via link /anabut.',
                  'info'
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                showAnabutInSidebar
                  ? 'bg-forest-800 text-white border-forest-800'
                  : 'bg-[#8C6A2E] text-white border-[#8C6A2E]'
              }`}
            >
              {showAnabutInSidebar ? (
                <>
                  <Eye className="w-3.5 h-3.5" /> Tampil di Sidebar
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" /> Tersembunyi (Via Link)
                </>
              )}
            </button>
          </div>
        </div>

        {/* Pengaturan Keamanan Akses Live (PIN Guru & NIS/NISN Orang Tua) */}
        <div className="p-4 rounded-2xl border border-[#DCEAF6] bg-[#EFF5FB] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-extrabold text-navy-800 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-cobalt-700" />
                Mode Keamanan Login Live (PIN Guru &amp; NIS/NISN Orang Tua)
              </h4>
              <Badge variant={requireLoginPin ? 'emerald' : 'amber'}>
                {requireLoginPin ? 'Aktif (Wajib PIN/NISN)' : 'Mode Preview (1-Klik)'}
              </Badge>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Aktifkan sebelum aplikasi live ke publik: Guru &amp; Kepala Sekolah wajib memasukkan <b>PIN Akses</b>, sedangkan Orang Tua/Siswa wajib verifikasi <b>NIS atau NISN</b> sebelum melihat rapor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 bg-white border border-[#D7E4F0] rounded-xl px-2.5 py-1">
              <span className="text-[11px] font-bold text-slate-600">PIN Default Guru:</span>
              <input
                type="text"
                value={defaultTeacherPin}
                onChange={(e) => updateGovernanceLocks({ defaultTeacherPin: e.target.value })}
                className="w-20 px-1.5 py-0.5 text-xs font-mono font-bold text-navy-800 border border-slate-200 rounded-lg text-center"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const nextVal = !requireLoginPin;
                updateGovernanceLocks({ requireLoginPin: nextVal });
                addToast(
                  nextVal
                    ? 'Mode Keamanan Live AKTIF: Guru wajib PIN dan Orang Tua wajib NIS/NISN.'
                    : 'Mode Preview 1-klik diaktifkan (tanpa verifikasi PIN saat masuk).',
                  nextVal ? 'success' : 'info'
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                requireLoginPin
                  ? 'bg-forest-800 text-white border-forest-800'
                  : 'bg-[#A8382B] text-white border-[#A8382B]'
              }`}
            >
              {requireLoginPin ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              {requireLoginPin ? 'Keamanan PIN Aktif' : 'Aktifkan PIN Live'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* 1. Kunci Bobot Penilaian */}
        <div className="p-4 rounded-2xl border border-[#DCEADF] bg-pastel-mint space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#DCEADF] flex items-center justify-center text-primary-700 shrink-0">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-navy-800">
                  1. Pengaturan Bobot Penilaian
                </h4>
                <p className="text-[11px] text-slate-600">
                  Rata-Rata TP %, STS %, SAS %, dan Formatif/Sumatif TP %.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                updateGovernanceLocks({ lockBobotAll: !lockBobotAll });
                addToast(
                  !lockBobotAll
                    ? 'Bobot penilaian dikunci massal untuk semua guru.'
                    : 'Kunci massal bobot penilaian dibuka.',
                  'info'
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border shrink-0 transition-all ${
                lockBobotAll
                  ? 'bg-[#A8382B] text-white border-[#A8382B]'
                  : 'bg-white text-forest-800 border-[#DCEADF]'
              }`}
            >
              {lockBobotAll ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              {lockBobotAll ? 'Terkunci Semua' : 'Kunci Massal'}
            </button>
          </div>

          {/* Standard Bobot Distributor */}
          <div className="p-3 rounded-xl bg-white border border-[#DCEADF] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-navy-800">
                Terapkan Standar Bobot ke Semua Mapel
              </span>
              <Button
                size="xs"
                variant="primary"
                icon={CheckCircle2}
                onClick={() =>
                  applyDefaultBobotToAllSubjects({
                    bobot: stdBobot,
                    includeFormatif: stdIncFmt,
                    bobotTp: stdBobotTp,
                  })
                }
              >
                Terapkan Massal
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="text-[10px] font-bold text-slate-500">Rata TP %</label>
                <input
                  type="number"
                  value={stdBobot.formatif}
                  onChange={(e) => setStdBobot((b) => ({ ...b, formatif: Number(e.target.value) || 0 }))}
                  className="w-full px-2 py-1 border border-slate-200 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500">STS %</label>
                <input
                  type="number"
                  value={stdBobot.sts}
                  onChange={(e) => setStdBobot((b) => ({ ...b, sts: Number(e.target.value) || 0 }))}
                  className="w-full px-2 py-1 border border-slate-200 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500">SAS %</label>
                <input
                  type="number"
                  value={stdBobot.sas}
                  onChange={(e) => setStdBobot((b) => ({ ...b, sas: Number(e.target.value) || 0 }))}
                  className="w-full px-2 py-1 border border-slate-200 rounded-lg font-bold"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1">
              <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={stdIncFmt}
                  onChange={(e) => setStdIncFmt(e.target.checked)}
                  className="rounded text-primary-600"
                />
                Libatkan Formatif TP
              </label>
              {stdIncFmt && (
                <div className="flex items-center gap-1.5">
                  <span>Fmt:</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={stdBobotTp.formatif}
                    onChange={(e) => {
                      const v = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                      setStdBobotTp({ formatif: v, sumatif: 100 - v });
                    }}
                    className="w-12 px-1.5 py-0.5 border border-slate-200 rounded text-center font-bold"
                  />
                  <span>% / Sum: {stdBobotTp.sumatif}%</span>
                </div>
              )}
            </div>
          </div>

          {/* Selective Teacher Access */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold text-forest-800 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Beri Akses Edit Bobot ke Guru Tertentu ({unlockedBobot.length} guru diizinkan):
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
              {teachers.map((t) => {
                const granted = unlockedBobot.includes(t.id);
                return (
                  <label
                    key={t.id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      granted
                        ? 'bg-forest-800 text-white border-forest-800'
                        : 'bg-white text-slate-600 border-[#DCEADF]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={granted}
                      onChange={() => toggleTeacherAccess('unlockedBobotTeachers', t.id)}
                      className="rounded text-primary-600"
                    />
                    <span>{t.nama}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* 2. Kunci Poin & Skala Anabut */}
        <div className="p-4 rounded-2xl border border-[#D9E8F0] bg-pastel-sky space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#D9E8F0] flex items-center justify-center text-cobalt-700 shrink-0">
                <FlaskConical className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-navy-800">
                  2. Pengaturan Poin &amp; Skala Anabut
                </h4>
                <p className="text-[11px] text-slate-600">
                  Poin PG/Isian/Uraian &amp; rentang nilai Min-Max PAP di <code>/anabut</code>.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                updateGovernanceLocks({ lockAnabutAll: !lockAnabutAll });
                addToast(
                  !lockAnabutAll
                    ? 'Poin & skala Anabut dikunci massal untuk semua guru.'
                    : 'Kunci massal poin Anabut dibuka.',
                  'info'
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border shrink-0 transition-all ${
                lockAnabutAll
                  ? 'bg-[#A8382B] text-white border-[#A8382B]'
                  : 'bg-white text-cobalt-700 border-[#D9E8F0]'
              }`}
            >
              {lockAnabutAll ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              {lockAnabutAll ? 'Terkunci Semua' : 'Kunci Massal'}
            </button>
          </div>

          {/* Standard Anabut Points Distributor */}
          <div className="p-3 rounded-xl bg-white border border-[#D9E8F0] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-navy-800">
                Standar Poin &amp; Skala Anabut Sekolah
              </span>
              <Button
                size="xs"
                variant="primary"
                icon={CheckCircle2}
                onClick={() =>
                  applyDefaultAnabutPointsToAllSessions({
                    pointsConfig: stdPoints,
                    ...stdScale,
                  })
                }
              >
                Terapkan Massal
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              {Object.values(DEFAULT_SOAL_TYPES).map((t) => (
                <div key={t.kode} className="p-2 rounded-lg bg-[#F8FBFE] border border-[#E2ECF5] space-y-1">
                  <div className="font-extrabold text-navy-800">{t.kode}</div>
                  <div className="flex items-center justify-between gap-1">
                    <span>B:</span>
                    <input
                      type="number"
                      step="0.5"
                      value={stdPoints[t.kode]?.benar ?? t.benar}
                      onChange={(e) =>
                        setStdPoints((p) => ({
                          ...p,
                          [t.kode]: { ...p[t.kode], benar: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-12 px-1 py-0.5 border border-slate-200 rounded text-center font-bold bg-white"
                    />
                  </div>
                  {t.hasHampir && (
                    <div className="flex items-center justify-between gap-1">
                      <span>HB:</span>
                      <input
                        type="number"
                        step="0.5"
                        value={stdPoints[t.kode]?.hampirBenar ?? 2.5}
                        onChange={(e) =>
                          setStdPoints((p) => ({
                            ...p,
                            [t.kode]: { ...p[t.kode], hampirBenar: Number(e.target.value) || 0 },
                          }))
                        }
                        className="w-12 px-1 py-0.5 border border-slate-200 rounded text-center font-bold bg-white"
                      />
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-1">
                    <span>S:</span>
                    <input
                      type="number"
                      step="0.5"
                      value={stdPoints[t.kode]?.salah ?? t.salah}
                      onChange={(e) =>
                        setStdPoints((p) => ({
                          ...p,
                          [t.kode]: { ...p[t.kode], salah: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-12 px-1 py-0.5 border border-slate-200 rounded text-center font-bold bg-white"
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1">
              <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={stdScale.useScale}
                  onChange={(e) => setStdScale((s) => ({ ...s, useScale: e.target.checked }))}
                  className="rounded text-primary-600"
                />
                Skala PAP Min–Max
              </label>
              <div className="flex items-center gap-1.5">
                <span>Min:</span>
                <input
                  type="number"
                  value={stdScale.scaleMin}
                  onChange={(e) => setStdScale((s) => ({ ...s, scaleMin: Number(e.target.value) || 0 }))}
                  className="w-12 px-1.5 py-0.5 border border-slate-200 rounded text-center font-bold"
                />
                <span>Max:</span>
                <input
                  type="number"
                  value={stdScale.scaleMax}
                  onChange={(e) => setStdScale((s) => ({ ...s, scaleMax: Number(e.target.value) || 100 }))}
                  className="w-12 px-1.5 py-0.5 border border-slate-200 rounded text-center font-bold"
                />
              </div>
            </div>
          </div>

          {/* Selective Teacher Access for Anabut */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold text-cobalt-800 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Beri Akses Edit Poin Anabut ke Guru Tertentu ({unlockedAnabut.length} guru diizinkan):
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
              {teachers.map((t) => {
                const granted = unlockedAnabut.includes(t.id);
                return (
                  <label
                    key={t.id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      granted
                        ? 'bg-cobalt-700 text-white border-cobalt-700'
                        : 'bg-white text-slate-600 border-[#D9E8F0]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={granted}
                      onChange={() => toggleTeacherAccess('unlockedAnabutTeachers', t.id)}
                      className="rounded text-primary-600"
                    />
                    <span>{t.nama}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
        </div>
      </CardContent>
    </Card>
  );
}
