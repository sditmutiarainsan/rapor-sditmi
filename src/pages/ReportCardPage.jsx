import React, { useRef, useState } from 'react';
import {
  FileCheck2,
  Printer,
  ChevronLeft,
  ChevronRight,
  HardDriveUpload,
  ExternalLink,
  CheckCircle2,
  ShieldCheck,
  QrCode,
  XCircle,
  Clock,
  BarChart3,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useRapor } from '../context/RaporContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { PageTransition } from '../components/ui/PageTransition';
import { RaporChartsView } from '../components/rapor/RaporChartsView';
import {
  DownloadAllAssessmentsButton,
  DownloadAllAssessmentsCard,
} from '../components/rapor/DownloadAllAssessmentsCard';
import { formatScore } from '../utils/raporCalculations';

function formatIndoDateTime(isoStr) {
  if (!isoStr) return '-';
  try {
    return new Date(isoStr).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoStr;
  }
}

export function RaporSheetView({
  sheetRef,
  school,
  currentClass,
  waliName,
  subjects,
  currentRow,
  effectiveAcademic,
  activeSubPeriode,
  activePeriodKey,
  approval,
  onSimulateScan,
}) {
  if (!currentRow) return null;

  const { student } = currentRow;
  const isSTS = activeSubPeriode === 'STS';
  const avg = isSTS ? currentRow.avgSTS : currentRow.avgSAS;
  const pred = isSTS ? currentRow.predikatSTS : currentRow.predikatSAS;
  const ekskuls = isSTS ? currentRow.ekskulSTS : currentRow.ekskulSAS;
  const abs = isSTS ? currentRow.absensiSummary.triwulan1 : currentRow.absensiSummary.triwulan2;
  const catatan = isSTS ? currentRow.catatanSTS : currentRow.catatanSAS;
  const tanggalRapor = isSTS
    ? effectiveAcademic.tanggalRaporSTS
    : effectiveAcademic.tanggalRaporSAS;

  const semesterDisplay = effectiveAcademic.semester === 'Genap' ? 'II (Dua)' : 'I (Satu)';

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const buildVerifyPath = (signer, token) =>
    `/verify?sid=${encodeURIComponent(student.id)}&period=${encodeURIComponent(
      activePeriodKey
    )}&sub=${encodeURIComponent(activeSubPeriode)}&signer=${encodeURIComponent(
      signer
    )}&token=${encodeURIComponent(token || '')}`;

  const waliPath = approval?.wali?.approved
    ? buildVerifyPath('wali', approval.wali.token)
    : '';
  const kepsekPath = approval?.kepsek?.approved
    ? buildVerifyPath('kepsek', approval.kepsek.token)
    : '';

  return (
    <div
      ref={sheetRef}
      className="print-sheet w-full max-w-[820px] bg-white rounded-2xl border border-[#E5E8E3] shadow-soft p-6 sm:p-10 text-slate-900"
    >
      {/* Kop Sekolah (Jika gambar Kop diupload, tampil full lebar paling atas tanpa garis hitam tambahan) */}
      {school.kopUrl ? (
        <div className="pb-2">
          <img
            src={school.kopUrl}
            alt={`Kop ${school.nama}`}
            className="w-full max-h-36 object-contain mx-auto"
          />
        </div>
      ) : (
        <div className="flex items-center gap-4 pb-4 border-b-2 border-slate-800">
          <img
            src={school.logoUrl || '/logo-sekolah.png'}
            alt="Logo Sekolah"
            className="h-14 w-auto max-w-[110px] object-contain shrink-0"
          />
          <div className="flex-1 text-center">
            <p className="text-[11px] font-bold uppercase tracking-widest text-primary-600">
              Sekolah Dasar Islam Terpadu
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold uppercase tracking-wide text-slate-900">
              {school.nama}
            </h2>
            <p className="text-xs text-slate-600">{school.alamat}</p>
          </div>
          <div className="w-16 hidden sm:block shrink-0" />
        </div>
      )}

      <div className="text-center my-4">
        <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-slate-900">
          LAPORAN HASIL BELAJAR PESERTA DIDIK
        </h3>
        <p className="text-xs sm:text-sm font-bold uppercase text-primary-600 mt-0.5">
          {isSTS
            ? `SUMATIF TENGAH SEMESTER ${effectiveAcademic.semester.toUpperCase()}`
            : `SUMATIF AKHIR SEMESTER ${effectiveAcademic.semester.toUpperCase()}`}
        </p>
      </div>

      {/* Identitas Peserta Didik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-xs mb-5 bg-[#F6F6F2] p-3.5 rounded-xl border border-[#E5E8E3]">
        <div className="space-y-1">
          <div className="flex">
            <span className="w-24 font-semibold text-slate-600 shrink-0">Nama</span>
            <span className="mr-2">:</span>
            <span className="font-bold text-slate-900">{student.nama}</span>
          </div>
          <div className="flex">
            <span className="w-24 font-semibold text-slate-600 shrink-0">NIS / NISN</span>
            <span className="mr-2">:</span>
            <span className="font-semibold">
              {student.nis || '-'} / {student.nisn || '-'}
            </span>
          </div>
          <div className="flex">
            <span className="w-24 font-semibold text-slate-600 shrink-0">Sekolah</span>
            <span className="mr-2">:</span>
            <span>{school.nama}</span>
          </div>
          <div className="flex">
            <span className="w-24 font-semibold text-slate-600 shrink-0">Alamat</span>
            <span className="mr-2">:</span>
            <span>{school.alamat}</span>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex">
            <span className="w-28 font-semibold text-slate-600 shrink-0">Kelas</span>
            <span className="mr-2">:</span>
            <span className="font-bold">{currentClass.nama.replace('Kelas ', '')}</span>
          </div>
          <div className="flex">
            <span className="w-28 font-semibold text-slate-600 shrink-0">Fase</span>
            <span className="mr-2">:</span>
            <span className="font-semibold">{currentClass.fase}</span>
          </div>
          <div className="flex">
            <span className="w-28 font-semibold text-slate-600 shrink-0">Semester</span>
            <span className="mr-2">:</span>
            <span>{semesterDisplay}</span>
          </div>
          <div className="flex">
            <span className="w-28 font-semibold text-slate-600 shrink-0">Tahun Ajaran</span>
            <span className="mr-2">:</span>
            <span className="font-semibold">{effectiveAcademic.tahunAkademik}</span>
          </div>
        </div>
      </div>

      {/* Tabel Nilai Akademik */}
      <div className="mb-5">
        <table className="w-full text-xs border-collapse border border-slate-300">
          <thead>
            <tr className="bg-pastel-mint text-slate-800">
              <th className="border border-slate-300 py-2 px-2 w-10 text-center">No</th>
              <th className="border border-slate-300 py-2 px-3 text-left w-[34%]">
                Mata Pelajaran
              </th>
              <th className="border border-slate-300 py-2 px-2 text-center w-20">Nilai Akhir</th>
              <th className="border border-slate-300 py-2 px-3 text-left">
                {isSTS ? 'Keterangan' : 'Capaian Kompetensi / Keterangan'}
              </th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((subj, idx) => {
              const res = currentRow.subjectResults[subj.kode];
              const nilai = isSTS ? res?.sts : res?.nilaiRaporSAS;
              return (
                <tr key={subj.kode}>
                  <td className="border border-slate-300 py-2 px-2 text-center font-semibold">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 py-2 px-3 font-semibold">{subj.nama}</td>
                  <td className="border border-slate-300 py-2 px-2 text-center font-extrabold">
                    {formatScore(nilai, isSTS ? 1 : 2)}
                  </td>
                  <td className="border border-slate-300 p-0 align-top">
                    {isSTS ? (
                      <div className="py-2 px-3">
                        <span
                          className={`font-semibold ${
                            res?.ketSTS === 'Perlu Bimbingan' ? 'text-amber-700' : 'text-slate-800'
                          }`}
                        >
                          {res?.ketSTS || '-'}
                        </span>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-300">
                        <p className="py-2 px-3 text-justify leading-relaxed text-slate-800">
                          {res?.deskripsiTertinggi}
                        </p>
                        {res?.deskripsiTerendah && (
                          <p className="py-2 px-3 text-justify leading-relaxed text-slate-700">
                            {res?.deskripsiTerendah}
                          </p>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            <tr className="bg-[#F6F6F2] font-bold">
              <td colSpan={2} className="border border-slate-300 py-2 px-3">
                Nilai Rata-Rata
              </td>
              <td className="border border-slate-300 py-2 px-2 text-center text-primary-600">
                {formatScore(avg, 2)}
              </td>
              <td className="border border-slate-300 py-2 px-3 text-slate-600 font-normal">
                {pred.label}
              </td>
            </tr>
            <tr className="bg-[#F6F6F2] font-bold">
              <td colSpan={2} className="border border-slate-300 py-2 px-3">
                Predikat
              </td>
              <td className="border border-slate-300 py-2 px-2 text-center text-primary-600">
                {pred.huruf}
              </td>
              <td className="border border-slate-300 py-2 px-3" />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Profil Lulusan */}
      <div className="mb-5">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
          <FileCheck2 className="w-3.5 h-3.5 text-primary-600" />
          Profil Lulusan
        </h4>
        <div className="border border-slate-300 rounded-lg p-3 text-xs leading-relaxed bg-[#FAFAF7]">
          {currentRow.profilNarasi}
        </div>
      </div>

      {/* Ekstrakurikuler */}
      <div className="mb-5">
        <table className="w-full text-xs border-collapse border border-slate-300">
          <thead>
            <tr className="bg-pastel-mint text-slate-800">
              <th className="border border-slate-300 py-1.5 px-2 w-10 text-center">No</th>
              <th className="border border-slate-300 py-1.5 px-3 text-left">Ekstrakurikuler</th>
              <th className="border border-slate-300 py-1.5 px-3 text-center w-24">Nilai</th>
              <th className="border border-slate-300 py-1.5 px-3 text-center w-28">
                Kehadiran (%)
              </th>
            </tr>
          </thead>
          <tbody>
            {ekskuls.map((ek, idx) => (
              <tr key={ek.id}>
                <td className="border border-slate-300 py-1.5 px-2 text-center">{idx + 1}</td>
                <td className="border border-slate-300 py-1.5 px-3 font-medium">{ek.nama}</td>
                <td className="border border-slate-300 py-1.5 px-3 text-center font-bold">
                  {ek.nilaiRapor}
                </td>
                <td className="border border-slate-300 py-1.5 px-3 text-center">
                  {ek.kehadiranPersen === '-' ? '-' : `${ek.kehadiranPersen}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Ketidakhadiran & Catatan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        <table className="w-full text-xs border-collapse border border-slate-300">
          <thead>
            <tr className="bg-pastel-mint">
              <th colSpan={3} className="border border-slate-300 py-1.5 px-3 text-left">
                Ketidakhadiran
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 py-1.5 px-3 w-1/2">Sakit</td>
              <td className="border border-slate-300 py-1.5 px-3 text-center font-bold">{abs.s}</td>
              <td className="border border-slate-300 py-1.5 px-3 w-16">hari</td>
            </tr>
            <tr>
              <td className="border border-slate-300 py-1.5 px-3">Izin</td>
              <td className="border border-slate-300 py-1.5 px-3 text-center font-bold">{abs.i}</td>
              <td className="border border-slate-300 py-1.5 px-3">hari</td>
            </tr>
            <tr>
              <td className="border border-slate-300 py-1.5 px-3">Tanpa Keterangan</td>
              <td className="border border-slate-300 py-1.5 px-3 text-center font-bold">{abs.a}</td>
              <td className="border border-slate-300 py-1.5 px-3">hari</td>
            </tr>
          </tbody>
        </table>

        <div className="border border-slate-300 flex flex-col">
          <div className="bg-pastel-mint border-b border-slate-300 py-1.5 px-3 text-xs font-bold">
            Catatan Wali Kelas
          </div>
          <div className="p-3 text-xs font-semibold text-slate-800 flex-1 flex items-center">
            {catatan}
          </div>
        </div>
      </div>

      <div className="border border-slate-300 mb-6">
        <div className="bg-[#F6F6F2] border-b border-slate-300 py-1.5 px-3 text-xs font-bold">
          Tanggapan Orang Tua / Wali Murid
        </div>
        <div className="h-14" />
      </div>

      {/* Tanda Tangan + Barcode QR Elektronik (Baris 1: Orang Tua & Wali Kelas; Baris 2 Tengah Bawah: Kepala Sekolah) */}
      <div className="text-xs space-y-6">
        <div className="grid grid-cols-2 gap-8 text-center items-end">
          {/* Orang Tua (Kiri) */}
          <div>
            <p className="mb-2">Mengetahui,</p>
            <p className="mb-2 font-semibold">Orang Tua / Wali Murid,</p>
            <div className="h-24" />
            <p className="font-semibold">( ............................................ )</p>
          </div>

          {/* Wali Kelas (Kanan) */}
          <div className="flex flex-col items-center">
            <p className="font-medium mb-1">{tanggalRapor}</p>
            <p className="mb-2 font-semibold">Wali Kelas,</p>
            {approval?.wali?.approved ? (
              <div className="flex flex-col items-center gap-1 my-1">
                <div className="p-1.5 bg-white border border-slate-200 rounded-xl">
                  <QRCodeSVG
                    value={`${origin}${waliPath}`}
                    size={74}
                    level="M"
                    fgColor="#113E32"
                  />
                </div>
                <span className="text-[9px] font-bold text-primary-700">
                  TTD Elektronik • {approval.wali.token}
                </span>
                <span className="text-[9px] text-slate-500">
                  {formatIndoDateTime(approval.wali.approvedAt)}
                </span>
                {onSimulateScan && (
                  <button
                    type="button"
                    onClick={() => onSimulateScan(waliPath)}
                    className="no-print text-[10px] font-bold text-cobalt-600 hover:underline mt-0.5"
                  >
                    Simulasi Scan QR →
                  </button>
                )}
              </div>
            ) : (
              <div className="h-24 flex items-center justify-center">
                <span className="no-print text-[10px] italic text-slate-400 px-2 py-1 rounded bg-slate-50 border border-dashed border-slate-200">
                  Menunggu ACC Wali Kelas
                </span>
              </div>
            )}
            <p className="font-bold underline mt-1">{approval?.wali?.approvedBy || waliName}</p>
          </div>
        </div>

        {/* Kepala Sekolah — Paling Bawah Pas Tengah */}
        <div className="flex justify-center pt-2">
          <div className="flex flex-col items-center text-center min-w-[240px]">
            <p className="mb-0.5">Mengetahui,</p>
            <p className="mb-2 font-semibold">Kepala {school.nama},</p>
            {approval?.kepsek?.approved ? (
              <div className="flex flex-col items-center gap-1 my-1">
                <div className="p-1.5 bg-white border border-slate-200 rounded-xl">
                  <QRCodeSVG
                    value={`${origin}${kepsekPath}`}
                    size={74}
                    level="M"
                    fgColor="#113E32"
                  />
                </div>
                <span className="text-[9px] font-bold text-primary-700">
                  TTD Elektronik • {approval.kepsek.token}
                </span>
                <span className="text-[9px] text-slate-500">
                  {formatIndoDateTime(approval.kepsek.approvedAt)}
                </span>
                {onSimulateScan && (
                  <button
                    type="button"
                    onClick={() => onSimulateScan(kepsekPath)}
                    className="no-print text-[10px] font-bold text-cobalt-600 hover:underline mt-0.5"
                  >
                    Simulasi Scan QR →
                  </button>
                )}
              </div>
            ) : (
              <div className="h-24 flex items-center justify-center">
                <span className="no-print text-[10px] italic text-slate-400 px-2 py-1 rounded bg-slate-50 border border-dashed border-slate-200">
                  Menunggu ACC Kepsek
                </span>
              </div>
            )}
            <p className="font-bold underline mt-1">
              {approval?.kepsek?.approvedBy || school.kepalaSekolah}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReportCardPage({ onNavigate, readOnlyParent = false }) {
  const {
    data,
    activeUser,
    activeClassId,
    legerClassId,
    activePeriodKey,
    currentPeriodStore,
    leger,
    activeSubPeriode,
    setActiveSubPeriode,
    effectiveAcademic,
    selectedStudentId,
    setSelectedStudentId,
    gasUrl,
    saveRaporToDrive,
    syncStatus,
    addToast,
    navigateRoute,
    approveRaporWali,
    revokeRaporWali,
    approveAllClassWali,
    approveRaporKepsek,
    revokeRaporKepsek,
    approveAllClassKepsek,
  } = useRapor();

  const printRef = useRef(null);
  const [driveUrl, setDriveUrl] = useState('');
  const [pageView, setPageView] = useState('all'); // 'all' | 'rapor' | 'grafik'

  const { school, classes, users } = data;
  const resolvedClassId = legerClassId || activeClassId;
  const currentClass = classes.find((c) => c.id === resolvedClassId) || {
    id: resolvedClassId,
    nama: resolvedClassId,
    fase: 'A',
  };
  const wali = users.find((u) => u.id === currentClass.waliKelasId);

  const subjects = leger.subjects;
  const rows = leger.rows;
  const currentIdx = Math.max(
    0,
    rows.findIndex((r) => r.student.id === selectedStudentId)
  );
  const currentRow = rows[currentIdx];

  if (!currentRow) {
    return (
      <PageTransition>
        <Card className="p-8 text-center space-y-2">
          <FileCheck2 className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-base font-extrabold text-navy-800">Belum Ada Data Siswa di Kelas Ini</h3>
          <p className="text-xs sm:text-sm text-slate-500">
            Silakan impor Excel Dapodik atau tambahkan peserta didik melalui menu <b>Data Siswa</b> / <b>Import, Periode &amp; Kenaikan</b>.
          </p>
        </Card>
      </PageTransition>
    );
  }

  const { student } = currentRow;
  const waliDisplayName =
    currentPeriodStore?.studentSnapshots?.[student.id]?.waliKelasNama || wali?.nama || 'Wali Kelas';
  const approvalKey = `${student.id}__${activeSubPeriode}`;
  const approval = currentPeriodStore.approvals?.[approvalKey] || {};
  const isWaliApproved = Boolean(approval.wali?.approved);
  const isKepsekApproved = Boolean(approval.kepsek?.approved);

  const role = activeUser?.role;
  const canActAsWali = role === 'wali_kelas' || role === 'superadmin';
  const canActAsKepsek = role === 'kepala_sekolah' || role === 'superadmin';

  const goPrev = () => {
    const prevIdx = currentIdx > 0 ? currentIdx - 1 : rows.length - 1;
    setSelectedStudentId(rows[prevIdx].student.id);
    setDriveUrl('');
  };

  const goNext = () => {
    const nextIdx = currentIdx < rows.length - 1 ? currentIdx + 1 : 0;
    setSelectedStudentId(rows[nextIdx].student.id);
    setDriveUrl('');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSaveToDrive = async () => {
    if (!gasUrl) {
      addToast('Hubungkan URL Google Apps Script di menu Pengaturan & Cloud terlebih dahulu.', 'error');
      onNavigate?.('pengaturan');
      return;
    }
    const htmlContent = printRef.current?.innerHTML || '';
    const wrappedHtml = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: Arial, sans-serif; color: #0f172a; font-size: 11px; margin: 16px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  th, td { border: 1px solid #334155; padding: 5px 7px; vertical-align: top; }
  th { background-color: #eef6f0; font-weight: bold; }
</style>
</head>
<body>${htmlContent}</body>
</html>`;

    const fileName = `Rapor_${activeSubPeriode}_${student.no}_${student.nama.replace(/\s+/g, '_')}.pdf`;
    try {
      const res = await saveRaporToDrive({
        fileName,
        htmlContent: wrappedHtml,
        studentName: student.nama,
        nis: student.nis,
        periode: activeSubPeriode,
      });
      if (res?.fileUrl) setDriveUrl(res.fileUrl);
    } catch {
      // handled
    }
  };

  return (
    <PageTransition className="space-y-5">
      {!readOnlyParent && (
        <Card className="p-4 no-print space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={goPrev}
                  className="p-2 rounded-xl border border-[#D8DDD7] hover:bg-pastel-cream text-navy-800"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <select
                  value={student.id}
                  onChange={(e) => {
                    setSelectedStudentId(e.target.value);
                    setDriveUrl('');
                  }}
                  className="px-3.5 py-2 text-xs sm:text-sm font-bold bg-white border border-[#D8DDD7] rounded-xl text-navy-800"
                >
                  {rows.map((r) => (
                    <option key={r.student.id} value={r.student.id}>
                      {r.student.no}. {r.student.nama}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={goNext}
                  className="p-2 rounded-xl border border-[#D8DDD7] hover:bg-pastel-cream text-navy-800"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="inline-flex bg-pastel-cream p-1 rounded-xl border border-[#E2E4DE]">
                {['STS', 'SAS'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setActiveSubPeriode(p)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      activeSubPeriode === p
                        ? 'bg-forest-800 text-white shadow-sm'
                        : 'text-slate-600 hover:text-navy-800'
                    }`}
                  >
                    Rapor {p}
                  </button>
                ))}
              </div>

              <div className="inline-flex bg-[#EFF5FB] p-1 rounded-xl border border-[#D7E4F0]">
                {[
                  { id: 'all', label: 'Rapor + Grafik' },
                  { id: 'rapor', label: 'Hal 1: Rapor' },
                  { id: 'grafik', label: 'Hal 2: Grafik Capaian' },
                ].map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setPageView(v.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      pageView === v.id
                        ? 'bg-white text-cobalt-700 shadow-sm'
                        : 'text-slate-500 hover:text-navy-800'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {driveUrl && (
                <a
                  href={driveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-pastel-mint text-forest-800 border border-[#CDE2D3]"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Buka File Drive
                </a>
              )}
              <Button
                variant="outline"
                size="sm"
                icon={HardDriveUpload}
                disabled={syncStatus === 'syncing'}
                onClick={handleSaveToDrive}
              >
                Simpan PDF ke Drive
              </Button>
              <DownloadAllAssessmentsButton
                classId={resolvedClassId}
                size="sm"
                variant="outline"
                label="Arsip Penilaian (.zip)"
              />
              <Button variant="primary" size="sm" icon={Printer} onClick={handlePrint}>
                Cetak / Save PDF
              </Button>
            </div>
          </div>

          {/* Panel ACC & Tanda Tangan Barcode Elektronik */}
          {(canActAsWali || canActAsKepsek) && (
            <div className="pt-3 border-t border-[#EEF0EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-extrabold text-navy-800 flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-primary-600" />
                  Status ACC Barcode:
                </span>
                <Badge variant={isWaliApproved ? 'emerald' : 'amber'}>
                  {isWaliApproved ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                  Wali Kelas: {isWaliApproved ? 'Sudah ACC' : 'Belum ACC'}
                </Badge>
                <Badge variant={isKepsekApproved ? 'emerald' : 'slate'}>
                  {isKepsekApproved ? <ShieldCheck className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                  Kepala Sekolah: {isKepsekApproved ? 'Sudah ACC (PDF Sah)' : 'Belum ACC'}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canActAsWali && (
                  <>
                    {!isWaliApproved ? (
                      <Button
                        size="xs"
                        variant="secondary"
                        icon={CheckCircle2}
                        onClick={() => approveRaporWali(student.id, activeSubPeriode)}
                      >
                        ACC Wali Kelas
                      </Button>
                    ) : (
                      <Button
                        size="xs"
                        variant="outline"
                        icon={XCircle}
                        onClick={() => revokeRaporWali(student.id, activeSubPeriode)}
                      >
                        Batalkan ACC Wali
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant="soft"
                      onClick={() => approveAllClassWali(activeClassId, activeSubPeriode)}
                    >
                      ACC Wali Semua Siswa
                    </Button>
                  </>
                )}

                {canActAsKepsek && (
                  <>
                    {!isKepsekApproved ? (
                      <Button
                        size="xs"
                        variant="primary"
                        icon={ShieldCheck}
                        onClick={() => approveRaporKepsek(student.id, activeSubPeriode)}
                      >
                        ACC Kepala Sekolah
                      </Button>
                    ) : (
                      <Button
                        size="xs"
                        variant="outline"
                        icon={XCircle}
                        onClick={() => revokeRaporKepsek(student.id, activeSubPeriode)}
                      >
                        Batalkan ACC Kepsek
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant="soft"
                      onClick={() => approveAllClassKepsek(activeClassId, activeSubPeriode)}
                    >
                      ACC Kepsek Semua
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </Card>
      )}

      {readOnlyParent && (
        <div className="flex justify-center no-print">
          <div className="inline-flex bg-white p-1 rounded-xl border border-[#D7E4F0] shadow-sm">
            {[
              { id: 'all', label: 'Tampilkan Lengkap (Rapor + Grafik Capaian)' },
              { id: 'rapor', label: 'Halaman 1: Rapor Nilai' },
              { id: 'grafik', label: 'Halaman 2: Grafik Capaian Belajar' },
            ].map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setPageView(v.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  pageView === v.id
                    ? 'bg-forest-800 text-white shadow-sm'
                    : 'text-slate-600 hover:text-navy-800'
                }`}
              >
                {v.id === 'grafik' && <BarChart3 className="w-3.5 h-3.5" />}
                {v.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Printable A4 Rapor Sheet (Page 1 & Page 2 Grafik Capaian) */}
      <div ref={printRef} className="flex flex-col items-center gap-6">
        {(pageView === 'all' || pageView === 'rapor') && (
          <RaporSheetView
            school={school}
            currentClass={currentClass}
            waliName={waliDisplayName}
            subjects={subjects}
            currentRow={currentRow}
            effectiveAcademic={effectiveAcademic}
            activeSubPeriode={activeSubPeriode}
            activePeriodKey={activePeriodKey}
            approval={approval}
            onSimulateScan={(path) => navigateRoute(path)}
          />
        )}
        {(pageView === 'all' || pageView === 'grafik') && (
          <RaporChartsView
            data={data}
            periodStore={currentPeriodStore}
            school={school}
            currentClass={currentClass}
            currentRow={currentRow}
            leger={leger}
            effectiveAcademic={effectiveAcademic}
            activeSubPeriode={activeSubPeriode}
          />
        )}
      </div>

      {!readOnlyParent && <DownloadAllAssessmentsCard classId={resolvedClassId} />}
    </PageTransition>
  );
}
