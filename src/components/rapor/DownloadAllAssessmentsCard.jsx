import React, { useMemo, useState } from 'react';
import { FolderArchive, Download, CheckCircle2, FileText, HardDriveUpload, ExternalLink } from 'lucide-react';
import { useRapor } from '../../context/RaporContext';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import {
  collectFilledAssessmentSummary,
  downloadAllAssessmentsZip,
  buildAllAssessmentsZipBuffer,
} from '../../utils/assessmentArchiveZip';
import { archiveZipFileToDrive } from '../../services/gasApi';

/**
 * Download button or full bottom card for packaging ALL filled teacher assessments
 * (Rapor Siswa, Nilai per Mapel, Anabut, Leger, Kehadiran, Ekskul, Profil)
 * as authentic PDF files organized into named folders inside a single .ZIP file.
 */
export function DownloadAllAssessmentsButton({
  classId,
  variant = 'secondary',
  size = 'sm',
  label = 'Download Seluruh Penilaian (.zip PDF)',
}) {
  const {
    data,
    activeClassId,
    activeUser,
    effectiveAcademic,
    currentPeriodStore,
    activeSubPeriode,
    addToast,
  } = useRapor();

  const [busy, setBusy] = useState(false);
  const resolvedClassId = classId || activeClassId;

  const handleDownload = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await downloadAllAssessmentsZip({
        data,
        currentPeriodStore,
        effectiveAcademic,
        activeSubPeriode,
        classId: resolvedClassId,
        activeUser,
      });
      addToast(
        `Berhasil mengunduh ${res.fileName} (${res.fileCount} file PDF dalam folder arsip).`,
        'success'
      );
    } catch (err) {
      addToast(`Gagal membuat ZIP penilaian: ${err?.message || 'Error'}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      size={size}
      variant={variant}
      icon={FolderArchive}
      disabled={busy}
      onClick={handleDownload}
    >
      {busy ? 'Mengemas PDF ke ZIP...' : label}
    </Button>
  );
}

export function DownloadAllAssessmentsCard({ classId }) {
  const {
    data,
    activeClassId,
    activeUser,
    effectiveAcademic,
    currentPeriodStore,
    activeSubPeriode,
    gasUrl,
    gasSecret,
    addToast,
  } = useRapor();

  const [busy, setBusy] = useState(false);
  const [driveUrl, setDriveUrl] = useState('');
  const resolvedClassId = classId || activeClassId;

  const summary = useMemo(
    () =>
      collectFilledAssessmentSummary({
        data,
        currentPeriodStore,
        effectiveAcademic,
        activeSubPeriode,
        classId: resolvedClassId,
        activeUser,
      }),
    [data, currentPeriodStore, effectiveAcademic, activeSubPeriode, resolvedClassId, activeUser]
  );

  const handleDownload = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await downloadAllAssessmentsZip({
        data,
        currentPeriodStore,
        effectiveAcademic,
        activeSubPeriode,
        classId: resolvedClassId,
        activeUser,
      });
      addToast(
        `Arsip lengkap ${res.fileName} (${res.fileCount} dokumen PDF) berhasil diunduh.`,
        'success'
      );
    } catch (err) {
      addToast(`Gagal mengemas arsip ZIP: ${err?.message || 'Terjadi kesalahan'}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadZipToDrive = async () => {
    if (!gasUrl || busy) return;
    setBusy(true);
    try {
      const res = await buildAllAssessmentsZipBuffer({
        data,
        currentPeriodStore,
        effectiveAcademic,
        activeSubPeriode,
        classId: resolvedClassId,
        activeUser,
        outputType: 'base64',
      });
      const uploaded = await archiveZipFileToDrive(
        gasUrl,
        {
          fileName: res.fileName,
          base64Data: res.data,
          kelas: activeUser?.role === 'guru_mapel' ? `GuruMapel_${activeUser?.subjectKode || ''}` : resolvedClassId,
        },
        gasSecret
      );
      if (uploaded?.fileUrl) setDriveUrl(uploaded.fileUrl);
      addToast(`Arsip ${res.fileName} berhasil disimpan ke Google Drive!`, 'success');
    } catch (err) {
      addToast(`Gagal simpan ZIP ke Drive: ${err?.message || 'Error'}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const isGuruMapel = summary.scope === 'guru_mapel';
  const folders = isGuruMapel
    ? [
        { name: '01_Nilai_Per_Mapel/', desc: `${summary.mapelCount} PDF Rekap & Bobot TP/STS/SAS` },
        { name: '02_Anabut_Analisis_Butir/', desc: `${summary.anabutCount} PDF Anabut UH/STS/SAS` },
        { name: '03_Capaian_Nilai_Rapor_Mapel/', desc: `${summary.legerCount} PDF Ringkasan Nilai Kelas` },
      ]
    : [
        { name: '01_Rapor_Siswa/', desc: `${summary.raporCount} PDF Rapor ${activeSubPeriode} Siswa` },
        { name: '02_Nilai_Per_Mapel/', desc: `${summary.mapelCount} PDF Mapel Terisi` },
        { name: '03_Anabut_Analisis_Butir/', desc: `${summary.anabutCount} PDF Anabut Terisi` },
        { name: '04_Leger_dan_Kehadiran/', desc: `${summary.legerCount} PDF Leger & Absensi` },
        ...(summary.extraCount > 0
          ? [{ name: '05_Ekstrakurikuler_dan_Profil/', desc: `${summary.extraCount} PDF Ekskul & Profil` }]
          : []),
      ];

  return (
    <Card className="p-5 sm:p-6 bg-pastel-mint border-[#CDE2D3] no-print">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-forest-800 text-white flex items-center justify-center shrink-0">
              <FolderArchive className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-navy-800">
                Arsip Akhir Penilaian Guru (Semua Dokumen dalam PDF &amp; ZIP)
              </h3>
              <p className="text-xs text-slate-600">
                Setelah seluruh pengisian rapor selesai, unduh arsip lengkap seluruh penilaian yang sudah diisi — otomatis dikemas dalam format <b>.PDF</b> dan dipisah ke beberapa folder bernama rapi di dalam satu file <b>.ZIP</b>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {folders.map((f) => (
              <div
                key={f.name}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-[#DCEADF] text-[11px]"
              >
                <FileText className="w-3.5 h-3.5 text-primary-600 shrink-0" />
                <span className="font-extrabold text-navy-800 font-mono">{f.name}</span>
                <span className="text-slate-500">• {f.desc}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
          <div className="flex flex-wrap items-center justify-end gap-2">
            {gasUrl && (
              <Button
                variant="outline"
                size="md"
                icon={HardDriveUpload}
                disabled={busy}
                onClick={handleUploadZipToDrive}
              >
                Simpan ZIP ke Drive
              </Button>
            )}
            <Button
              variant="primary"
              size="md"
              icon={busy ? CheckCircle2 : Download}
              disabled={busy}
              onClick={handleDownload}
            >
              {busy ? 'Mengemas PDF ke ZIP...' : 'Download Seluruh Penilaian (.zip)'}
            </Button>
          </div>
          {driveUrl && (
            <a
              href={driveUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-forest-800 hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Buka File Arsip ZIP di Google Drive
            </a>
          )}
          <div className="flex items-center justify-end gap-1.5">
            <Badge variant="emerald">Format PDF + ZIP</Badge>
            <Badge variant="sky">{isGuruMapel ? 'Semua Kelas Ajar' : resolvedClassId}</Badge>
          </div>
        </div>
      </div>
    </Card>
  );
}
