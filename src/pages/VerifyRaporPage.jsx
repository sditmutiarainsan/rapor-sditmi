import React, { useEffect, useRef } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Printer,
  ArrowLeft,
  FileText,
  Calendar,
} from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { RaporSheetView } from './ReportCardPage';
import { calcClassLeger } from '../utils/raporCalculations';

function formatIndoDate(isoStr) {
  if (!isoStr) return '-';
  try {
    return new Date(isoStr).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoStr;
  }
}

export function VerifyRaporPage() {
  const { data, routeSearch, navigateRoute, gasUrl, syncPullFromCloud } = useRapor();
  const pulledRef = useRef(false);

  const params = new URLSearchParams(routeSearch);
  const sid = params.get('sid') || '';
  const periodKey = params.get('period') || `${data.academicPeriod.tahunAkademik}__${data.academicPeriod.semester}`;
  const subPeriode = params.get('sub') || 'SAS';
  const scannedToken = params.get('token') || '';

  const [tahunAkademik, semester] = periodKey.split('__');
  const periodStore = data.periodData?.[periodKey];
  const student = data.students.find((s) => s.id === sid);
  const currentClass = data.classes.find((c) => c.id === student?.classId);
  const waliUser = data.users.find((u) => u.id === currentClass?.waliKelasId);

  const approvalKey = `${sid}__${subPeriode}`;
  const approval = periodStore?.approvals?.[approvalKey] || {};
  const waliSigned = Boolean(approval.wali?.approved);
  const kepsekSigned = Boolean(approval.kepsek?.approved);

  useEffect(() => {
    if (gasUrl && !pulledRef.current && (!student || !periodStore || (!waliSigned && !kepsekSigned))) {
      pulledRef.current = true;
      syncPullFromCloud().catch(() => {});
    }
  }, [gasUrl, student, periodStore, waliSigned, kepsekSigned, syncPullFromCloud]);

  const tokenMatches =
    !scannedToken ||
    scannedToken === approval.wali?.token ||
    scannedToken === approval.kepsek?.token;

  const isFullySigned = waliSigned && kepsekSigned && tokenMatches;

  const leger =
    student && periodStore
      ? calcClassLeger({
          students: data.students,
          classId: student.classId,
          periodStore,
          masterSubjects: data.masterSubjects,
          predikatRules: data.predikatRules,
          ekskulList: data.ekskulList,
          profilRubrik: data.profilRubrik,
          semester: semester || 'Ganjil',
          deskripsiMode: data.school?.deskripsiMode || 'tp',
        })
      : null;
  const currentRow = leger?.rows.find((r) => r.student.id === sid);

  return (
    <div className="min-h-screen bg-[#F6F6F2] text-navy-800 py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3">
            <img
              src={data.school.logoUrl || '/logo-sekolah.png'}
              alt="Logo"
              className="h-10 w-auto object-contain"
            />
            <div>
              <h1 className="text-base font-extrabold text-navy-800">{data.school.nama}</h1>
              <p className="text-xs text-primary-600 font-bold">
                Sistem Verifikasi Tanda Tangan Elektronik Rapor
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigateRoute('/')}>
            Kembali ke Portal
          </Button>
        </div>

        {/* Status Verification Card */}
        {!student || !periodStore || (!waliSigned && !kepsekSigned) ? (
          <Card className="p-6 bg-[#FDF0ED] border-[#F4CFC7]">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-[#A8382B] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-extrabold text-[#A8382B]">
                  Dokumen Belum Disahkan atau Data Verifikasi Tidak Ditemukan
                </h2>
                <p className="text-xs sm:text-sm text-slate-700 mt-1">
                  Tanda tangan elektronik rapor tidak ditemukan atau belum di-ACC oleh Wali Kelas dan Kepala Sekolah.
                </p>
              </div>
            </div>
          </Card>
        ) : (
          <>
            <Card className="overflow-hidden no-print">
              <div
                className={`p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isFullySigned ? 'bg-forest-800' : 'bg-[#8C6A2E]'
                }`}
              >
                <div className="flex items-center gap-3">
                  {isFullySigned ? (
                    <ShieldCheck className="w-7 h-7 text-pastel-mint shrink-0" />
                  ) : (
                    <Clock className="w-7 h-7 text-pastel-sand shrink-0" />
                  )}
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider opacity-85">
                      Verifikasi Barcode E-Rapor
                    </span>
                    <h2 className="text-lg font-extrabold">
                      {isFullySigned
                        ? 'Sah & Ditandatangani Lengkap (Wali Kelas + Kepala Sekolah)'
                        : 'Ditandatangani oleh Wali Kelas — Menunggu ACC Kepala Sekolah'}
                    </h2>
                  </div>
                </div>
                {isFullySigned && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Printer}
                    onClick={() => window.print()}
                  >
                    Cetak / Unduh PDF Resmi
                  </Button>
                )}
              </div>

              <CardContent className="space-y-5">
                {/* Identitas Siswa */}
                <div className="p-4 rounded-2xl bg-[#F6F6F2] border border-[#E5E8E3] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Nama Peserta Didik</span>
                    <span className="font-extrabold text-navy-800 text-sm">{student.nama}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">NIS / NISN • Kelas</span>
                    <span className="font-bold text-navy-800">
                      {student.nis || '-'} / {student.nisn || '-'} • {student.classId}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Periode Rapor</span>
                    <span className="font-bold text-primary-700">
                      TA {tahunAkademik} • Smt {semester} ({subPeriode})
                    </span>
                  </div>
                </div>

                {/* Detail Penandatangan */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Wali Kelas Signer Box */}
                  <div className="p-4 rounded-2xl bg-pastel-mint border border-[#DCEADF] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase text-forest-800">
                        1. Tanda Tangan Wali Kelas
                      </span>
                      <Badge variant="emerald">
                        <CheckCircle2 className="w-3 h-3" /> Terverifikasi
                      </Badge>
                    </div>
                    <p className="text-sm font-extrabold text-navy-800">
                      {approval.wali?.approvedBy || waliUser?.nama}
                    </p>
                    <p className="text-xs text-slate-600 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-primary-600" />
                      Tanggal TTD: <b>{formatIndoDate(approval.wali?.approvedAt)}</b>
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">
                      Kode Verifikasi: {approval.wali?.token}
                    </p>
                  </div>

                  {/* Kepala Sekolah Signer Box */}
                  <div
                    className={`p-4 rounded-2xl border space-y-2 ${
                      kepsekSigned
                        ? 'bg-pastel-sky border-[#D9E8F0]'
                        : 'bg-pastel-sand border-[#EAE1CF]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase text-navy-800">
                        2. Tanda Tangan Kepala Sekolah
                      </span>
                      <Badge variant={kepsekSigned ? 'sky' : 'amber'}>
                        {kepsekSigned ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> Terverifikasi
                          </>
                        ) : (
                          <>
                            <Clock className="w-3 h-3" /> Belum ACC
                          </>
                        )}
                      </Badge>
                    </div>
                    {kepsekSigned ? (
                      <>
                        <p className="text-sm font-extrabold text-navy-800">
                          {approval.kepsek?.approvedBy || data.school.kepalaSekolah}
                        </p>
                        <p className="text-xs text-slate-600 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-cobalt-600" />
                          Tanggal TTD: <b>{formatIndoDate(approval.kepsek?.approvedAt)}</b>
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">
                          Kode Verifikasi: {approval.kepsek?.token}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-[#7E5D23] leading-relaxed pt-1">
                        Kepala Sekolah (<b>{data.school.kepalaSekolah}</b>) belum memberikan ACC pada dokumen rapor ini.
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Conditional Official PDF View */}
            {isFullySigned ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between no-print">
                  <h3 className="text-sm font-extrabold text-navy-800 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary-600" />
                    Dokumen Rapor Resmi (Siap Cetak / Save PDF)
                  </h3>
                  <Button size="sm" icon={Printer} onClick={() => window.print()}>
                    Download / Cetak PDF Resmi
                  </Button>
                </div>
                <div className="flex justify-center">
                  <RaporSheetView
                    school={data.school}
                    currentClass={currentClass || { nama: student.classId, fase: 'A' }}
                    waliName={waliUser?.nama || 'Wali Kelas'}
                    subjects={leger.subjects}
                    currentRow={currentRow}
                    effectiveAcademic={{
                      tahunAkademik: tahunAkademik || data.academicPeriod.tahunAkademik,
                      semester: semester || data.academicPeriod.semester,
                      tanggalRaporSTS: data.academicPeriod.tanggalRaporSTS,
                      tanggalRaporSAS: data.academicPeriod.tanggalRaporSAS,
                    }}
                    activeSubPeriode={subPeriode}
                    activePeriodKey={periodKey}
                    approval={approval}
                  />
                </div>
              </div>
            ) : (
              <Card className="p-6 bg-pastel-sand border-[#EAE1CF] no-print">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-6 h-6 text-[#8C6A2E] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-extrabold text-[#7E5D23]">
                      PDF Rapor Resmi Belum Ditampilkan
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-700 mt-1 leading-relaxed">
                      Saat ini rapor baru ditandatangani oleh <b>Wali Kelas</b>. Dokumen PDF Rapor Resmi hanya akan muncul dan dapat diunduh setelah mendapatkan <b>tanda tangan (ACC) dari Kepala Sekolah</b>.
                    </p>
                  </div>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}
