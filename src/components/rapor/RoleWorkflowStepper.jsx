import React, { useState, useMemo } from 'react';
import {
  Compass,
  CheckCircle2,
  Circle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useRapor } from '../../context/RaporContext';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';

/**
 * Reusable interactive Workflow Stepper tailored per user role:
 * - superadmin | kepala_sekolah | wali_kelas | guru_mapel | orang_tua
 * Helps every user immediately understand their exact next step and jump straight to it.
 */
export function RoleWorkflowStepper({
  onNavigate,
  onGuruMapelStep,
  onOrangTuaTab,
  defaultExpanded = true,
}) {
  const {
    data,
    activeUser,
    activeClassId,
    activeSubPeriode,
    effectiveAcademic,
    currentPeriodStore,
    leger,
    schoolMonitoring,
    gasUrl,
    adminPasscode,
    navigateRoute,
  } = useRapor();

  const [expanded, setExpanded] = useState(defaultExpanded);
  const role = activeUser?.role || 'wali_kelas';
  const locks = data.governanceLocks || {};

  const securityWarnings = useMemo(() => {
    if (role !== 'superadmin') return [];
    const warns = [];
    if (adminPasscode === 'admin123') {
      warns.push({ label: 'Passcode admin masih default (admin123)', target: 'pengaturan_cloud' });
    }
    if (!locks.requireLoginPin) {
      warns.push({ label: 'Mode PIN Login Live belum diaktifkan', target: 'pengaturan_penilaian' });
    }
    if (!gasUrl) {
      warns.push({ label: 'URL Google Apps Script Cloud belum dihubungkan', target: 'pengaturan_cloud' });
    }
    return warns;
  }, [role, adminPasscode, locks.requireLoginPin, gasUrl]);

  const config = useMemo(() => {
    if (role === 'superadmin') {
      const hasMapped = data.students.length > 0 && data.classes.length > 0;
      const anyKepsekAcc = schoolMonitoring.some((m) => m.kepsekAccCount > 0);
      return {
        badge: 'Alur Kerja Superadmin',
        title: 'Panduan Persiapan & Pengawasan E-Rapor Sekolah',
        tone: 'bg-pastel-mint border-[#DCEADF]',
        steps: [
          {
            id: 'identitas',
            title: 'Identitas, Kop & Tema',
            desc: `TA ${effectiveAcademic.tahunAkademik} • Smt ${effectiveAcademic.semester}`,
            done: Boolean(data.school?.nama && effectiveAcademic?.tahunAkademik),
            actionLabel: 'Tampilan',
            onAction: () => onNavigate?.('pengaturan_tampilan'),
          },
          {
            id: 'mapping',
            title: 'Data Siswa & Mapping Guru',
            desc: `${data.students.length} siswa • ${data.classes.length} rombel`,
            done: hasMapped,
            actionLabel: 'Import & Mapping',
            onAction: () => onNavigate?.('import_siswa'),
          },
          {
            id: 'governance',
            title: 'Kunci Bobot, Anabut & PIN Live',
            desc: locks.requireLoginPin ? 'PIN Login Live Aktif' : 'PIN Login belum aktif',
            done: Boolean(locks.requireLoginPin),
            actionLabel: 'Keamanan & Kunci',
            onAction: () => onNavigate?.('pengaturan_penilaian'),
          },
          {
            id: 'monitoring',
            title: 'Monitoring Progres & ACC',
            desc: anyKepsekAcc ? 'Sebagian rapor sudah ACC Kepsek' : 'Pantau kesiapan kelas',
            done: anyKepsekAcc,
            actionLabel: 'Monitoring',
            onAction: () => onNavigate?.('monitoring'),
          },
          {
            id: 'cloud',
            title: 'Sinkron Cloud & Arsip',
            desc: gasUrl ? 'Google Sheets terhubung' : 'Simpan URL Apps Script',
            done: Boolean(gasUrl),
            actionLabel: 'Cloud GAS',
            onAction: () => onNavigate?.('pengaturan_cloud'),
          },
        ],
      };
    }

    if (role === 'kepala_sekolah') {
      const totalAcc = schoolMonitoring.reduce((a, m) => a + (m.kepsekAccCount || 0), 0);
      const avgPct = schoolMonitoring.length
        ? Math.round(schoolMonitoring.reduce((a, m) => a + m.overallPct, 0) / schoolMonitoring.length)
        : 0;
      return {
        badge: 'Alur Kerja Kepala Sekolah',
        title: 'Panduan Monitoring & Pengesahan Rapor Sekolah',
        tone: 'bg-pastel-sky border-[#D9E8F0]',
        steps: [
          {
            id: 'pantau',
            title: '1. Pantau Progres Pengisian',
            desc: `Rata-rata kesiapan sekolah saat ini ${avgPct}%`,
            done: avgPct >= 50,
            actionLabel: 'Lihat Tabel Rombel',
            onAction: () => onNavigate?.('monitoring'),
          },
          {
            id: 'cek_leger',
            title: '2. Tinjau Leger & Anabut',
            desc: 'Periksa rekap nilai STS/SAS & analisis soal',
            done: avgPct >= 75,
            actionLabel: 'Buka Leger',
            onAction: () => onNavigate?.('leger'),
          },
          {
            id: 'acc_kepsek',
            title: '3. ACC Rapor (Terbitkan PDF Sah)',
            desc: `${totalAcc} rapor siswa telah di-ACC Kepala Sekolah`,
            done: totalAcc > 0,
            actionLabel: 'Panel ACC Rapor',
            onAction: () => onNavigate?.('rapor'),
          },
          {
            id: 'arsip',
            title: '4. Unduh Arsip Penilaian (.zip)',
            desc: 'Paket PDF Rapor, Leger, Mapel & Anabut per kelas',
            done: totalAcc > 0,
            actionLabel: 'Ke Akhir Rapor',
            onAction: () => onNavigate?.('rapor'),
          },
        ],
      };
    }

    if (role === 'guru_mapel') {
      const subjKode = activeUser?.subjectKode || 'PAI';
      const subjCfg = leger.subjects.find((s) => s.kode === subjKode) || leger.subjects[0];
      const hasTp = (subjCfg?.babs || []).some((b) =>
        (b.tps || []).some((t) => t.deskripsi && t.deskripsi.trim() !== '')
      );
      const st = leger.subjectStats.find((x) => x.kode === subjKode) || {};
      const hasGrades = (st.stsFilledCount || 0) > 0 || (st.sasFilledCount || 0) > 0;
      const anabutKeys = Object.keys(currentPeriodStore?.anabut || {}).filter((k) =>
        k.includes(`__${subjKode}__`)
      );
      return {
        badge: `Alur Kerja Guru Mapel (${subjKode})`,
        title: `Langkah Pengisian Nilai Mata Pelajaran — ${activeClassId}`,
        tone: 'bg-pastel-mint border-[#DCEADF]',
        steps: [
          {
            id: 'bab_tp',
            title: '1. Atur BAB, Capaian & TP',
            desc: 'Susun BAB & TP (bisa disalin ke semua kelas ajar)',
            done: hasTp,
            actionLabel: 'Buka BAB & TP',
            onAction: () => onGuruMapelStep?.('bab_tp'),
          },
          {
            id: 'anabut',
            title: '2. Isi Formatif / Sinkron /anabut',
            desc: anabutKeys.length ? `${anabutKeys.length} sesi Anabut tersimpan` : 'Gunakan /anabut atau Import Excel',
            done: hasGrades || anabutKeys.length > 0,
            actionLabel: 'Input / Anabut',
            onAction: () => onGuruMapelStep?.('nilai'),
          },
          {
            id: 'rekap',
            title: '3. Cek Rekap & Pengalian Nilai',
            desc: 'Pastikan Rata TP, STS, SAS & deskripsi tepat',
            done: hasGrades,
            actionLabel: 'Lihat Rekap',
            onAction: () => onGuruMapelStep?.('rekap'),
          },
          {
            id: 'zip',
            title: '4. Download Seluruh Penilaian (.zip)',
            desc: 'Unduh PDF Mapel & Anabut terfolder di bawah ini',
            done: hasGrades,
            actionLabel: 'Buka /anabut',
            onAction: () => navigateRoute('/anabut'),
          },
        ],
      };
    }

    if (role === 'orang_tua') {
      return {
        badge: 'Panduan Orang Tua / Siswa',
        title: 'Cara Melihat & Memverifikasi Rapor Digital Ananda',
        tone: 'bg-pastel-sky border-[#D9E8F0]',
        steps: [
          {
            id: 'profil',
            title: '1. Periksa Identitas Siswa',
            desc: 'Pastikan Nama, NISN, Kelas & Wali Kelas sesuai',
            done: true,
            actionLabel: 'Tab Profil',
            onAction: () => onOrangTuaTab?.('profil'),
          },
          {
            id: 'periode',
            title: '2. Pilih Semester & Tahun Ajaran',
            desc: 'Bisa melihat arsip semester maupun tahun sebelumnya',
            done: true,
            actionLabel: 'Tab Rapor',
            onAction: () => onOrangTuaTab?.('rapor'),
          },
          {
            id: 'grafik',
            title: '3. Tinjau Capaian & Grafik',
            desc: 'Bandingkan nilai siswa, rata-rata kelas & angkatan',
            done: true,
            actionLabel: 'Buka Rapor',
            onAction: () => onOrangTuaTab?.('rapor'),
          },
          {
            id: 'cetak',
            title: '4. Cetak PDF & Scan QR TTD',
            desc: 'QR barcode mengonfirmasi pengesahan Wali & Kepsek',
            done: true,
            actionLabel: 'Lihat Rapor',
            onAction: () => onOrangTuaTab?.('rapor'),
          },
        ],
      };
    }

    // Default: Wali Kelas
    const classCount = leger.rows.length;
    const anyAbs = leger.rows.some((r) => {
      const a = r.absensiSummary?.semesterAktif;
      return a && (a.s > 0 || a.i > 0 || a.a > 0);
    });
    const hasGrades = leger.subjectStats.some((s) => (s.stsFilledCount || 0) > 0 || (s.sasFilledCount || 0) > 0);
    const hasProfil = leger.rows.some((r) => {
      const p = currentPeriodStore?.profilNilai?.[r.student.id];
      return p && Object.keys(p).length > 0;
    });
    const waliAccCount = leger.rows.filter(
      (r) => currentPeriodStore?.approvals?.[`${r.student.id}__${activeSubPeriode}`]?.wali?.approved
    ).length;

    return {
      badge: `Alur Kerja Wali Kelas (${activeClassId})`,
      title: 'Urutan Pengisian Rapor Hingga Unduh Arsip Penilaian',
      tone: 'bg-pastel-mint border-[#DCEADF]',
      steps: [
        {
          id: 'absensi',
          title: '1. Kehadiran Bulanan',
          desc: anyAbs ? 'Data S/I/A sudah terisi' : 'Isi atau import S/I/A per bulan',
          done: anyAbs,
          actionLabel: 'Kehadiran',
          onAction: () => onNavigate?.('absensi'),
        },
        {
          id: 'nilai',
          title: '2. Bobot, BAB/TP & Nilai Mapel',
          desc: 'Atur bobot, TP & sinkron /anabut',
          done: hasGrades,
          actionLabel: 'Kelola Nilai',
          onAction: () => onNavigate?.('nilai'),
        },
        {
          id: 'profil',
          title: '3. Profil Lulusan & Catatan',
          desc: 'Lengkapi dimensi profil & catatan wali',
          done: hasProfil,
          actionLabel: 'Profil',
          onAction: () => onNavigate?.('profil'),
        },
        {
          id: 'acc',
          title: '4. Leger, ACC Wali & Rapor',
          desc: `${waliAccCount}/${classCount} siswa sudah di-ACC Wali`,
          done: classCount > 0 && waliAccCount === classCount,
          actionLabel: 'Rapor & ACC',
          onAction: () => onNavigate?.('rapor'),
        },
        {
          id: 'zip',
          title: '5. Download Seluruh Penilaian (.zip)',
          desc: 'Unduh seluruh PDF terfolder di akhir Rapor',
          done: classCount > 0 && waliAccCount === classCount,
          actionLabel: 'Ke Akhir Rapor',
          onAction: () => onNavigate?.('rapor'),
        },
      ],
    };
  }, [
    role,
    data.school?.nama,
    data.students.length,
    data.classes.length,
    effectiveAcademic,
    locks.requireLoginPin,
    locks.lockBobotAll,
    schoolMonitoring,
    gasUrl,
    activeUser?.subjectKode,
    activeClassId,
    activeSubPeriode,
    currentPeriodStore,
    leger,
    onNavigate,
    onGuruMapelStep,
    onOrangTuaTab,
    navigateRoute,
  ]);

  const completedCount = config.steps.filter((s) => s.done).length;

  return (
    <Card className={`p-4 sm:p-5 border ${config.tone} no-print`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-forest-800 text-white flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary-700">
                {config.badge}
              </span>
              <Badge variant={completedCount === config.steps.length ? 'emerald' : 'sky'}>
                {completedCount}/{config.steps.length} Langkah Siap
              </Badge>
            </div>
            <h3 className="text-sm font-extrabold text-navy-800 mt-0.5">{config.title}</h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#D7E4F0] text-[11px] font-bold text-navy-800 hover:bg-[#EFF5FB] transition-colors"
        >
          {expanded ? (
            <>
              Sembunyikan Panduan <ChevronUp className="w-3.5 h-3.5" />
            </>
          ) : (
            <>
              Lihat Alur Kerja <ChevronDown className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 space-y-3">
          {securityWarnings.length > 0 && (
            <div className="p-3 rounded-xl bg-[#FEF6E8] border border-[#EED9B7] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#8C5B15] font-bold">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Daftar Keamanan Sebelum Live: {securityWarnings.map((w) => w.label).join(' • ')}</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate?.(securityWarnings[0].target)}
                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-forest-800 hover:underline shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Atur Sekarang →
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
            {config.steps.map((step) => (
              <div
                key={step.id}
                className="p-3 rounded-xl bg-white border border-[#DCEADF] flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1">
                  <div className="flex items-start gap-2">
                    {step.done ? (
                      <CheckCircle2 className="w-4 h-4 text-primary-600 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
                    )}
                    <p className="text-xs font-extrabold text-navy-800 leading-snug">{step.title}</p>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug pl-6">{step.desc}</p>
                </div>

                {step.onAction && (
                  <button
                    type="button"
                    onClick={step.onAction}
                    className="ml-6 inline-flex items-center gap-1 text-[11px] font-extrabold text-cobalt-700 hover:text-forest-800 transition-colors text-left"
                  >
                    {step.actionLabel} <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
