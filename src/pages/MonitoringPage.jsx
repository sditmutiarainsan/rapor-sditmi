import React, { useRef } from 'react';
import { Activity, Users, CheckCircle2, School, Eye, FileCheck2, AlertCircle, ShieldCheck } from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageTransition } from '../components/ui/PageTransition';
import { LandscapePrintControl } from '../components/rapor/LandscapePrintControl';
import { RoleWorkflowStepper } from '../components/rapor/RoleWorkflowStepper';
import { formatScore } from '../utils/raporCalculations';

export function MonitoringPage({ onNavigate }) {
  const tableRef = useRef(null);
  const {
    data,
    schoolMonitoring,
    effectiveAcademic,
    activeSubPeriode,
    setActiveClassId,
    activeUser,
    currentPeriodStore,
    approveAllClassKepsek,
    isSuperadminBase,
    startBypass,
  } = useRapor();

  const canKepsekAcc = activeUser?.role === 'kepala_sekolah' || isSuperadminBase;

  const totalStudents = data.students.length;
  const totalClasses = data.classes.length;
  const avgOverallPct = totalClasses
    ? Math.round(schoolMonitoring.reduce((a, m) => a + m.overallPct, 0) / totalClasses)
    : 0;
  const readyClasses = schoolMonitoring.filter((m) => m.stsPct >= 80 || m.sasPct >= 80).length;

  const inspectClass = (classId, targetPage = 'dashboard') => {
    setActiveClassId(classId);
    onNavigate(targetPage);
  };

  const bypassWali = (waliId) => {
    const wali = data.users.find((u) => u.id === waliId);
    if (wali) {
      startBypass(wali);
      onNavigate('dashboard');
    }
  };

  return (
    <PageTransition className="space-y-6">
      {/* Solid Clean Hero */}
      <div className="rounded-2xl bg-white border border-[#E5E8E3] p-6 sm:p-7 shadow-soft">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-cobalt-50 border border-cobalt-100 text-cobalt-700 text-[11px] font-extrabold uppercase tracking-wider">
              <Activity className="w-3.5 h-3.5 text-primary-600" />
              Monitoring Sekolah — TA {effectiveAcademic.tahunAkademik} (Smt{' '}
              {effectiveAcademic.semester})
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-800 mt-2">
              Pemantauan Pengisian <span className="text-primary-600">E-Rapor Sekolah.</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Pantau kelengkapan pengisian BAB, Capaian BAB, Tujuan Pembelajaran, Formatif/Sumatif TP, UTS/STS, dan UAS/SAS seluruh kelas.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-[#DCEAF6] shadow-card shrink-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Kepala Sekolah</p>
            <p className="text-sm font-extrabold text-navy-800 mt-0.5">{data.school.kepalaSekolah}</p>
          </div>
        </div>
      </div>

      {/* Panduan Workflow Terarah Superadmin / Kepala Sekolah */}
      <RoleWorkflowStepper onNavigate={onNavigate} />

      {/* Solid Forest Pine Stat Ribbon */}
      <div className="rounded-2xl bg-forest-800 text-white p-5 shadow-soft grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-pastel-mint text-forest-800 flex items-center justify-center shrink-0">
            <School className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-extrabold leading-none">{totalClasses}</p>
            <p className="text-xs text-white/80 mt-1">Rombel Aktif</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-pastel-sky text-cobalt-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-extrabold leading-none">{totalStudents}</p>
            <p className="text-xs text-white/80 mt-1">Siswa Dapodik</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-pastel-seafoam text-[#16685C] flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-extrabold leading-none">{avgOverallPct}%</p>
            <p className="text-xs text-white/80 mt-1">Progres Input Nilai</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-pastel-sand text-[#8C6A2E] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-extrabold leading-none">
              {readyClasses} / {totalClasses}
            </p>
            <p className="text-xs text-white/80 mt-1">Kelas Siap Rapor</p>
          </div>
        </div>
      </div>

      {/* Table per Class */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <CardTitle
            icon={Activity}
            subtitle={`Status progres pengisian per rombongan belajar (${activeSubPeriode === 'STS' ? 'UTS / STS' : 'UAS / SAS'})`}
          >
            Progres Pengisian Rapor per Kelas
          </CardTitle>
          <LandscapePrintControl
            tableRef={tableRef}
            school={data.school}
            title={`REKAP MONITORING PENGISIAN E-RAPOR — ${activeSubPeriode}`}
            subtitle={`TA ${effectiveAcademic.tahunAkademik} • Semester ${effectiveAcademic.semester} • Kepala Sekolah: ${data.school.kepalaSekolah}`}
            waliName={data.school.kepalaSekolah}
            showSignatures={false}
          />
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-2xl border border-[#E2ECF5]">
            <table ref={tableRef} className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F5F9FC] border-b border-[#E2ECF5] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Wali Kelas</th>
                  <th className="py-3 px-3 text-center">Siswa</th>
                  <th className="py-3 px-3 text-center">TP Terisi</th>
                  <th className="py-3 px-3 text-center">Capaian BAB</th>
                  <th className="py-3 px-4 min-w-[130px]">Formatif</th>
                  <th className="py-3 px-4 min-w-[130px]">UTS/STS</th>
                  <th className="py-3 px-4 min-w-[130px]">UAS/SAS</th>
                  <th className="py-3 px-3 text-center">Rata Kelas</th>
                  <th className="py-3 px-3 text-center">ACC Barcode</th>
                  <th data-no-print="true" className="py-3 px-4 text-right">Monitoring</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF3F9] text-xs sm:text-sm">
                {schoolMonitoring.map((m) => {
                  const avg = activeSubPeriode === 'STS' ? m.classAvgSTS : m.classAvgSAS;
                  const classStudents = data.students.filter((s) => s.classId === m.classInfo.id);
                  const waliAccCount = classStudents.filter(
                    (s) => currentPeriodStore.approvals?.[`${s.id}__${activeSubPeriode}`]?.wali?.approved
                  ).length;
                  const kepsekAccCount = classStudents.filter(
                    (s) => currentPeriodStore.approvals?.[`${s.id}__${activeSubPeriode}`]?.kepsek?.approved
                  ).length;
                  return (
                    <tr key={m.classInfo.id} className="hover:bg-[#F8FBFE]">
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-navy-800">{m.classInfo.nama}</div>
                        <span className="text-[11px] text-slate-400">Fase {m.classInfo.fase}</span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700">{m.waliNama}</td>
                      <td className="py-3 px-3 text-center font-bold text-navy-800">
                        {m.totalStudents}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <Badge variant={m.tpDescReady > 0 ? 'emerald' : 'slate'}>
                          {m.tpDescReady}/{m.totalSubjects} mapel
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <Badge variant={m.babCapaianReady > 0 ? 'sky' : 'slate'}>
                          {m.babCapaianReady}/{m.totalSubjects} mapel
                        </Badge>
                      </td>
                      {[m.formatifPct, m.stsPct, m.sasPct].map((pct, i) => (
                        <td key={i} className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-[#EDF3F9] rounded-lg overflow-hidden">
                              <div
                                style={{ width: `${pct}%` }}
                                className={`h-full rounded-lg ${
                                  pct >= 80
                                    ? 'bg-primary-500'
                                    : pct >= 30
                                      ? 'bg-amber-400'
                                      : 'bg-slate-300'
                                }`}
                              />
                            </div>
                            <span className="text-xs font-bold text-slate-600 w-9 text-right">
                              {pct}%
                            </span>
                          </div>
                        </td>
                      ))}
                      <td className="py-3 px-3 text-center font-extrabold text-primary-700">
                        {avg > 0 ? formatScore(avg, 1) : '-'}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="inline-flex flex-col items-center gap-1">
                          <Badge variant={waliAccCount > 0 ? 'sky' : 'slate'}>
                            Wali: {waliAccCount}/{m.totalStudents}
                          </Badge>
                          <Badge variant={kepsekAccCount > 0 ? 'emerald' : 'slate'}>
                            Kepsek: {kepsekAccCount}/{m.totalStudents}
                          </Badge>
                        </div>
                      </td>
                      <td data-no-print="true" className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {canKepsekAcc && waliAccCount > 0 && kepsekAccCount < waliAccCount && (
                            <Button
                              size="xs"
                              variant="primary"
                              icon={ShieldCheck}
                              onClick={() => approveAllClassKepsek(m.classInfo.id, activeSubPeriode)}
                            >
                              ACC Kepsek
                            </Button>
                          )}
                          <Button
                            size="xs"
                            variant="outline"
                            icon={Eye}
                            onClick={() => inspectClass(m.classInfo.id, 'leger')}
                          >
                            Leger
                          </Button>
                          <Button
                            size="xs"
                            variant="soft"
                            icon={FileCheck2}
                            onClick={() => inspectClass(m.classInfo.id, 'rapor')}
                          >
                            Rapor
                          </Button>
                          {isSuperadminBase && m.classInfo.waliKelasId && (
                            <Button
                              size="xs"
                              variant="secondary"
                              onClick={() => bypassWali(m.classInfo.waliKelasId)}
                            >
                              Bypass
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
            <AlertCircle className="w-4 h-4 text-cobalt-600 shrink-0" />
            <span>
              Progres dihitung otomatis dari daftar kelas, bobot, BAB/TP, nilai, absensi, dan pengesahan yang diisi Wali Kelas & Guru Mapel.
            </span>
          </div>
        </CardContent>
      </Card>
    </PageTransition>
  );
}
