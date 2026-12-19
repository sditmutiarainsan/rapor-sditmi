import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users,
  Award,
  CheckCircle2,
  BookOpen,
  TrendingUp,
  AlertTriangle,
  FileCheck2,
  ArrowRight,
  CalendarDays,
  CalendarCheck,
  Sliders,
  Layers,
  CheckSquare,
  BarChart3,
} from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { PredikatBadge, Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageTransition } from '../components/ui/PageTransition';
import { RoleWorkflowStepper } from '../components/rapor/RoleWorkflowStepper';
import { formatScore } from '../utils/raporCalculations';

export function DashboardPage({ onNavigate }) {
  const {
    data,
    leger,
    currentPeriodStore,
    activeClassId,
    activeSubPeriode,
    effectiveAcademic,
    activeUser,
    setSelectedStudentId,
  } = useRapor();

  const [dashboardView, setDashboardView] = useState('progres'); // 'progres' | 'capaian'

  const { school, users, classes } = data;
  const isSTS = activeSubPeriode === 'STS';
  const currentClass = classes.find((c) => c.id === activeClassId) || { nama: activeClassId, fase: 'A' };
  const wali = users.find((u) => u.id === currentClass.waliKelasId);

  const classAvg = isSTS ? leger.classAvgSTS : leger.classAvgSAS;
  const sortedByRank = [...leger.rows].sort((a, b) =>
    isSTS ? a.rankSTS - b.rankSTS : a.rankSAS - b.rankSAS
  );

  const dist = { A: 0, B: 0, C: 0, D: 0 };
  leger.rows.forEach((r) => {
    const h = isSTS ? r.predikatSTS.huruf : r.predikatSAS.huruf;
    if (dist[h] !== undefined) dist[h] += 1;
  });

  const classStudentsCount = leger.rows.length;
  const tuntasCount = leger.rows.filter((r) => (isSTS ? r.avgSTS : r.avgSAS) >= 65).length;
  const tuntasPct = classStudentsCount ? Math.round((tuntasCount / classStudentsCount) * 100) : 0;

  const subjectsMissingFormatif = leger.subjectStats.filter(
    (s) => classStudentsCount > 0 && s.missingFormatifCount === classStudentsCount
  );

  const totalKetidakhadiran = leger.rows.reduce((acc, r) => {
    const s = isSTS ? r.absensiSummary.triwulan1 : r.absensiSummary.semesterAktif;
    return acc + s.s + s.i + s.a;
  }, 0);

  const openStudentRapor = (studentId) => {
    setSelectedStudentId(studentId);
    onNavigate('rapor');
  };

  const canEdit = activeUser?.role === 'superadmin' || activeUser?.role === 'wali_kelas';

  // Per-class Progress Pengisian Rapor (%) metrics
  const totalSubj = leger.subjects.length;
  const deskripsiMode = school?.deskripsiMode || 'tp';
  const tpReadySubjects = leger.subjects.filter((subj) =>
    (subj.babs || []).some((b) =>
      deskripsiMode === 'bab'
        ? b.capaianBab && b.capaianBab.trim() !== ''
        : (b.tps || []).some((t) => t.deskripsi && t.deskripsi.trim() !== '')
    )
  ).length;
  const deskripsiReadyPct = totalSubj ? Math.round((tpReadySubjects / totalSubj) * 100) : 0;

  const subjectProgressRows = leger.subjects.map((subj) => {
    const stat = leger.subjectStats.find((s) => s.kode === subj.kode) || {};
    const fmtCount = classStudentsCount - (stat.missingFormatifCount ?? classStudentsCount);
    const fmtPct = classStudentsCount ? Math.round((fmtCount / classStudentsCount) * 100) : 0;
    const stsPct = classStudentsCount
      ? Math.round(((stat.stsFilledCount || 0) / classStudentsCount) * 100)
      : 0;
    const sasPct = classStudentsCount
      ? Math.round(((stat.sasFilledCount || 0) / classStudentsCount) * 100)
      : 0;
    const hasTp = (subj.babs || []).some((b) =>
      (b.tps || []).some((t) => t.deskripsi && t.deskripsi.trim() !== '')
    );
    const avgPct = Math.round(((hasTp ? 100 : 0) + fmtPct + stsPct + sasPct) / 4);
    return {
      kode: subj.kode,
      nama: subj.nama,
      ownerType: subj.ownerType,
      hasTp,
      fmtPct,
      stsPct,
      sasPct,
      avgPct,
    };
  });

  const avgFormatifPct = totalSubj
    ? Math.round(subjectProgressRows.reduce((a, r) => a + r.fmtPct, 0) / totalSubj)
    : 0;
  const avgStsPct = totalSubj
    ? Math.round(subjectProgressRows.reduce((a, r) => a + r.stsPct, 0) / totalSubj)
    : 0;
  const avgSasPct = totalSubj
    ? Math.round(subjectProgressRows.reduce((a, r) => a + r.sasPct, 0) / totalSubj)
    : 0;
  const profilFilledCount = leger.rows.filter((r) => {
    const p = currentPeriodStore?.profilNilai?.[r.student.id];
    return p && Object.keys(p).length > 0;
  }).length;
  const profilPct = classStudentsCount ? Math.round((profilFilledCount / classStudentsCount) * 100) : 0;
  const waliAccCount = leger.rows.filter(
    (r) => currentPeriodStore?.approvals?.[`${r.student.id}__${activeSubPeriode}`]?.wali?.approved
  ).length;
  const kepsekAccCount = leger.rows.filter(
    (r) => currentPeriodStore?.approvals?.[`${r.student.id}__${activeSubPeriode}`]?.kepsek?.approved
  ).length;
  const waliAccPct = classStudentsCount ? Math.round((waliAccCount / classStudentsCount) * 100) : 0;
  const kepsekAccPct = classStudentsCount ? Math.round((kepsekAccCount / classStudentsCount) * 100) : 0;

  const overallProgresPct = Math.round(
    (deskripsiReadyPct + avgFormatifPct + avgStsPct + avgSasPct + profilPct + waliAccPct) / 6
  );

  const workflowSteps = [
    {
      step: 'Langkah 1',
      title: 'Kehadiran / Bulan',
      desc: 'Isi rekap S/I/A bulanan siswa di kelas.',
      icon: CalendarCheck,
      target: 'absensi',
      cardBg: 'bg-pastel-mint border-[#DCEADF]',
      iconBg: 'bg-white text-primary-600 border border-[#DCEADF]',
    },
    {
      step: 'Langkah 2',
      title: 'Bobot TP & Rapor',
      desc: 'Atur bobot Rata TP, UTS/STS, UAS/SAS & Formatif TP.',
      icon: Sliders,
      target: 'nilai',
      cardBg: 'bg-pastel-sky border-[#D9E8F0]',
      iconBg: 'bg-white text-cobalt-600 border border-[#D9E8F0]',
    },
    {
      step: 'Langkah 3',
      title: 'BAB, Capaian & TP',
      desc: 'Tentukan BAB, Capaian BAB & Tujuan Pembelajaran.',
      icon: Layers,
      target: 'nilai',
      cardBg: 'bg-pastel-seafoam border-[#D6EAE5]',
      iconBg: 'bg-white text-[#16685C] border border-[#D6EAE5]',
    },
    {
      step: 'Langkah 4',
      title: 'Nilai TP & Ujian',
      desc: 'Input Formatif/Sumatif TP serta UTS/STS & UAS/SAS.',
      icon: CheckSquare,
      target: 'nilai',
      cardBg: 'bg-pastel-sand border-[#EAE1CF]',
      iconBg: 'bg-white text-[#8C6A2E] border border-[#EAE1CF]',
    },
    {
      step: 'Langkah 5',
      title: 'Rekap & Rapor',
      desc: 'Import Excel, lihat rekap & cetak Rapor.',
      icon: FileCheck2,
      target: 'rapor',
      cardBg: 'bg-pastel-mint border-[#DCEADF]',
      iconBg: 'bg-white text-forest-800 border border-[#DCEADF]',
    },
  ];

  return (
    <PageTransition className="space-y-6">
      {/* Solid Clean Hero Section matching Helix reference */}
      <div className="relative overflow-hidden rounded-2xl bg-white border border-[#E5E8E3] p-6 sm:p-8 shadow-soft">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-cobalt-50 border border-cobalt-100 text-cobalt-700 text-[11px] font-extrabold uppercase tracking-wider">
              <CalendarDays className="w-3.5 h-3.5 text-primary-600" />
              <span>
                TA {effectiveAcademic.tahunAkademik} • Semester {effectiveAcademic.semester} •{' '}
                {isSTS ? 'UTS / STS' : 'UAS / SAS'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-navy-800 leading-tight">
              E-Rapor {currentClass.nama}.{' '}
              <span className="text-primary-600">Terstruktur & Akurat.</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {school.nama} (Fase {currentClass.fase}) — Wali Kelas:{' '}
              <span className="font-bold text-navy-800">{wali?.nama || 'Belum Dipetakan'}</span> •{' '}
              <span className="font-bold text-primary-700">{classStudentsCount} Peserta Didik</span>.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {canEdit && (
                <Button onClick={() => onNavigate('nilai')} iconRight={ArrowRight}>
                  Kelola Mapel & Nilai
                </Button>
              )}
              <Button variant="outline" onClick={() => onNavigate('rapor')} icon={FileCheck2}>
                Preview Rapor A4
              </Button>
            </div>
          </div>

          {/* Right Accent Cards (Varied Solids) */}
          <div className="grid grid-cols-2 gap-3 shrink-0 lg:w-72">
            <div className="p-3.5 rounded-2xl bg-pastel-mint border border-[#DCEADF] shadow-card">
              <div className="w-8 h-8 rounded-xl bg-white text-primary-600 border border-[#DCEADF] flex items-center justify-center mb-2">
                <Users className="w-4 h-4" />
              </div>
              <p className="text-lg font-extrabold text-navy-800">{classStudentsCount}</p>
              <p className="text-[11px] font-medium text-slate-600">Siswa Aktif</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-pastel-sky border border-[#D9E8F0] shadow-card">
              <div className="w-8 h-8 rounded-xl bg-white text-cobalt-600 border border-[#D9E8F0] flex items-center justify-center mb-2">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <p className="text-lg font-extrabold text-navy-800">{tuntasPct}%</p>
              <p className="text-[11px] font-medium text-slate-600">Ketuntasan Kelas</p>
            </div>
          </div>
        </div>
      </div>

      <RoleWorkflowStepper onNavigate={onNavigate} />

      {/* Solid Forest Pine Horizontal Stat Ribbon */}
      <div className="rounded-2xl bg-forest-800 text-white p-5 shadow-soft grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-pastel-mint text-forest-800 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-extrabold leading-none">{classStudentsCount}</p>
            <p className="text-xs text-white/80 mt-1">Peserta Didik</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-pastel-sky text-cobalt-700 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-extrabold leading-none">
              {formatScore(classAvg, 1)}
            </p>
            <p className="text-xs text-white/80 mt-1">Rata-Rata {isSTS ? 'UTS/STS' : 'UAS/SAS'}</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-pastel-seafoam text-[#16685C] flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-extrabold leading-none">{leger.subjects.length}</p>
            <p className="text-xs text-white/80 mt-1">Mata Pelajaran</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-pastel-sand text-[#8C6A2E] flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-extrabold leading-none">{totalKetidakhadiran}</p>
            <p className="text-xs text-white/80 mt-1">Total Absen S/I/A</p>
          </div>
        </div>
      </div>

      {/* 5-Card Quick Workflow Strip (inspired by "How Can We Help You?") */}
      {canEdit && (
        <Card>
          <CardHeader>
            <CardTitle
              icon={CheckCircle2}
              subtitle="Urutan kerja terpadu untuk melengkapi nilai & cetak rapor"
            >
              Alur Kerja Wali Kelas
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {workflowSteps.map((ws) => {
              const Icon = ws.icon;
              return (
                <button
                  key={ws.step}
                  type="button"
                  onClick={() => onNavigate(ws.target)}
                  className={`p-4 rounded-2xl border hover:shadow-card transition-all text-left group flex flex-col justify-between ${ws.cardBg}`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${ws.iconBg}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-forest-800 bg-white px-2 py-0.5 rounded-lg border border-black/5">
                        {ws.step}
                      </span>
                    </div>
                    <p className="text-xs font-extrabold text-navy-800">{ws.title}</p>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{ws.desc}</p>
                  </div>
                  <div className="mt-3 text-xs font-bold text-cobalt-600 group-hover:text-primary-600 flex items-center gap-1">
                    Buka <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>
      )}

      {!isSTS && subjectsMissingFormatif.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-amber-900">
                Nilai Formatif (TP / Ulangan Harian) Belum Terisi
              </h4>
              <p className="text-xs text-amber-800/90 mt-0.5">
                Pada {activeClassId}, mapel{' '}
                <span className="font-semibold">
                  {subjectsMissingFormatif.map((s) => s.kode).join(', ')}
                </span>{' '}
                belum memiliki nilai formatif (TP/UH).
              </p>
            </div>
          </div>
          {canEdit && (
            <Button
              size="xs"
              variant="outline"
              onClick={() => onNavigate('nilai')}
              className="border-amber-300 text-amber-900 hover:bg-amber-100 shrink-0"
            >
              Isi Nilai
            </Button>
          )}
        </div>
      )}

      {/* View Switcher Button: Progres Pengisian Rapor (%) [Default] vs Capaian Rata-Rata */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5E8E3] rounded-2xl p-3 shadow-card">
        <div className="inline-flex bg-[#EFF5FB] p-1 rounded-xl border border-[#D7E4F0] gap-1">
          <button
            type="button"
            onClick={() => setDashboardView('progres')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              dashboardView === 'progres'
                ? 'bg-forest-800 text-white shadow-sm'
                : 'text-slate-600 hover:text-navy-800'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            Progres Pengisian Rapor ({overallProgresPct}%)
          </button>
          <button
            type="button"
            onClick={() => setDashboardView('capaian')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              dashboardView === 'capaian'
                ? 'bg-forest-800 text-white shadow-sm'
                : 'text-slate-600 hover:text-navy-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Capaian Rata-Rata
          </button>
        </div>

        <span className="text-xs text-slate-500 font-medium px-2">
          Periode aktif: <b className="text-navy-800">{isSTS ? 'UTS / STS' : 'UAS / SAS'}</b>
        </span>
      </div>

      {dashboardView === 'progres' ? (
        <div className="space-y-6">
          {/* Ringkasan Progres Komponen Rapor Kelas */}
          <Card>
            <CardHeader>
              <CardTitle
                icon={CheckCircle2}
                subtitle={`Persentase kelengkapan pengisian rapor ${activeClassId} (${classStudentsCount} siswa)`}
              >
                Progres Pengisian Rapor {activeClassId}
              </CardTitle>
              <Badge variant={overallProgresPct >= 80 ? 'emerald' : 'sky'}>
                Total Kesiapan: {overallProgresPct}%
              </Badge>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {[
                  {
                    label: deskripsiMode === 'bab' ? 'Capaian BAB Terisi' : 'Deskripsi TP Terisi',
                    pct: deskripsiReadyPct,
                    info: `${tpReadySubjects}/${totalSubj} mapel`,
                    target: 'nilai',
                    tone: 'bg-primary-500',
                  },
                  {
                    label: 'Nilai TP (Formatif & Sumatif)',
                    pct: avgFormatifPct,
                    info: 'Rata-rata input TP per mapel',
                    target: 'nilai',
                    tone: 'bg-cobalt-600',
                  },
                  {
                    label: 'Nilai UTS / STS',
                    pct: avgStsPct,
                    info: 'Terisi dari seluruh siswa',
                    target: 'nilai',
                    tone: 'bg-primary-500',
                  },
                  {
                    label: 'Nilai UAS / SAS',
                    pct: avgSasPct,
                    info: 'Terisi dari seluruh siswa',
                    target: 'nilai',
                    tone: 'bg-forest-800',
                  },
                  {
                    label: 'Profil Lulusan',
                    pct: profilPct,
                    info: `${profilFilledCount}/${classStudentsCount} siswa`,
                    target: 'profil',
                    tone: 'bg-cobalt-600',
                  },
                  {
                    label: `ACC Barcode (${activeSubPeriode})`,
                    pct: Math.round((waliAccPct + kepsekAccPct) / 2),
                    info: `Wali ${waliAccPct}% • Kepsek ${kepsekAccPct}%`,
                    target: 'rapor',
                    tone: 'bg-forest-800',
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-4 rounded-2xl border border-[#E2ECF5] bg-[#F8FBFE] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-navy-800">{item.label}</span>
                      <span className="text-sm font-extrabold text-primary-700">{item.pct}%</span>
                    </div>
                    <div className="h-2.5 w-full bg-[#E2ECF5] rounded-xl overflow-hidden">
                      <div
                        style={{ width: `${item.pct}%` }}
                        className={`h-full rounded-xl ${item.tone}`}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{item.info}</span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onNavigate(item.target)}
                          className="font-bold text-cobalt-700 hover:underline"
                        >
                          Buka →
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Detail Progres per Mata Pelajaran */}
              <div className="overflow-x-auto rounded-2xl border border-[#E2ECF5]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#EFF5FB] border-b border-[#D7E4F0] text-[11px] font-bold uppercase text-navy-800">
                      <th className="py-2.5 px-4">Mata Pelajaran</th>
                      <th className="py-2.5 px-3 text-center">BAB &amp; TP</th>
                      <th className="py-2.5 px-3 text-center">Nilai TP</th>
                      <th className="py-2.5 px-3 text-center">UTS / STS</th>
                      <th className="py-2.5 px-3 text-center">UAS / SAS</th>
                      <th className="py-2.5 px-4 min-w-[160px]">Progres Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF3F9]">
                    {subjectProgressRows.map((row) => (
                      <tr key={row.kode} className="hover:bg-[#F8FBFE]">
                        <td className="py-2.5 px-4">
                          <div className="font-bold text-navy-800">{row.nama}</div>
                          <span className="text-[10px] text-slate-400">
                            {row.kode} • {row.ownerType === 'guru_mapel' ? 'Guru Mapel' : 'Wali Kelas'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <Badge variant={row.hasTp ? 'emerald' : 'slate'}>
                            {row.hasTp ? '100%' : '0%'}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-cobalt-700">
                          {row.fmtPct}%
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-primary-700">
                          {row.stsPct}%
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-forest-800">
                          {row.sasPct}%
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-[#EDF3F9] rounded-lg overflow-hidden">
                              <div
                                style={{ width: `${row.avgPct}%` }}
                                className={`h-full rounded-lg ${
                                  row.avgPct >= 80
                                    ? 'bg-primary-500'
                                    : row.avgPct >= 40
                                      ? 'bg-amber-400'
                                      : 'bg-slate-300'
                                }`}
                              />
                            </div>
                            <span className="font-extrabold text-navy-800 w-9 text-right">
                              {row.avgPct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
      /* Analytics Grid — Capaian Rata-Rata */
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle
              icon={BookOpen}
              subtitle={`Rata-rata nilai ${activeClassId} per mapel (${isSTS ? 'UTS / STS' : 'UAS / SAS'})`}
            >
              Capaian Rata-Rata Mata Pelajaran
            </CardTitle>
            <Badge variant="emerald">{leger.subjects.length} Mapel</Badge>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {leger.subjectStats.map((stat, idx) => {
              const val = isSTS ? stat.avgSts : stat.avgSas;
              const pct = Math.min(100, Math.max(0, val));
              const isBelowKkm = val > 0 && val < stat.kkm;
              return (
                <div key={stat.kode} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-navy-800 truncate">{stat.nama}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#EFF5FB] text-cobalt-700 font-bold">
                        {stat.ownerType === 'guru_mapel' ? 'Guru Mapel' : 'Wali Kelas'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`font-extrabold ${isBelowKkm ? 'text-amber-600' : 'text-primary-700'}`}>
                        {val > 0 ? formatScore(val, 1) : '-'}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        ({isSTS ? stat.tuntasSts : stat.tuntasSas}/{classStudentsCount} tuntas)
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full bg-[#EDF3F9] rounded-xl overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.45, delay: idx * 0.03 }}
                      className={`h-full rounded-xl ${
                        isBelowKkm ? 'bg-amber-500' : 'bg-primary-500'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle icon={Award} subtitle={`Periode ${isSTS ? 'UTS / STS' : 'UAS / SAS'}`}>
                Sebaran Predikat
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              {[
                { key: 'A', label: 'Sangat Baik (≥89)', color: 'bg-primary-50 border-primary-200 text-primary-800' },
                { key: 'B', label: 'Baik (77–88)', color: 'bg-cobalt-50 border-cobalt-200 text-cobalt-700' },
                { key: 'C', label: 'Cukup (65–76)', color: 'bg-amber-50 border-amber-200 text-amber-700' },
                { key: 'D', label: 'Bimbingan (<65)', color: 'bg-rose-50 border-rose-200 text-rose-700' },
              ].map((item) => (
                <div key={item.key} className={`p-3 rounded-2xl border ${item.color}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-extrabold">{dist[item.key]}</span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-white/80">
                      {item.key}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium mt-1 opacity-90">{item.label}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle icon={TrendingUp} subtitle="Klik untuk buka rapor">
                5 Peringkat Teratas
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {sortedByRank.slice(0, 5).map((r) => {
                const rank = isSTS ? r.rankSTS : r.rankSAS;
                const avg = isSTS ? r.avgSTS : r.avgSAS;
                const pred = isSTS ? r.predikatSTS.huruf : r.predikatSAS.huruf;
                return (
                  <button
                    key={r.student.id}
                    type="button"
                    onClick={() => openStudentRapor(r.student.id)}
                    className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border border-[#EDF3F9] hover:border-primary-300 hover:bg-primary-50/40 transition-all text-left group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-xl bg-cobalt-50 text-cobalt-700 text-xs font-extrabold flex items-center justify-center shrink-0">
                        #{rank}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-navy-800 truncate group-hover:text-primary-700">
                          {r.student.nama}
                        </p>
                        <p className="text-[11px] text-slate-400">NIS {r.student.nis || '-'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-extrabold text-navy-800">
                        {avg > 0 ? formatScore(avg, 1) : '-'}
                      </span>
                      <PredikatBadge huruf={pred} />
                    </div>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => onNavigate('leger')}
                className="w-full pt-2 text-xs font-bold text-cobalt-600 hover:text-primary-600 flex items-center justify-center gap-1"
              >
                Lihat Leger Lengkap <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </CardContent>
          </Card>
        </div>
      </div>
      )}
    </PageTransition>
  );
}
