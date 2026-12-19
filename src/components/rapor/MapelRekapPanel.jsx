import React, { useRef } from 'react';
import { Download, Upload, FileSpreadsheet, Calculator } from 'lucide-react';
import { useRapor } from '../../context/RaporContext';
import { Button } from '../ui/Button';
import { Badge, PredikatBadge } from '../ui/Badge';
import { LandscapePrintControl } from './LandscapePrintControl';
import {
  exportMapelTemplateXlsx,
  importMapelGradesXlsx,
  exportMapelRekapXlsx,
} from '../../utils/mapelExcelHelper';
import { formatScore, roundNum } from '../../utils/raporCalculations';

/**
 * Reusable panel for:
 * 1) Downloading per-subject Excel Template (Formatif/Sumatif TP, STS, SAS)
 * 2) Importing student scores from Excel Template
 * 3) Displaying full Rekap Keseluruhan per Mata Pelajaran:
 *    Judul Bab, Capaian Bab, TP (Formatif, Sumatif, Nilai TP), Rata-Rata TP,
 *    UTS/STS, UAS/SAS + Bobot Pengaliannya + Narasi Rapor (Mode TP / BAB)
 */
export function MapelRekapPanel({ classId, subjectObj, legerRows }) {
  const { data, activeUser, effectiveAcademic, currentPeriodStore, bulkImportMapelGrades, addToast } = useRapor();
  const importRef = useRef(null);
  const tableRef = useRef(null);

  if (!subjectObj) return null;

  const babs = subjectObj.babs || [];
  const includeFormatif = subjectObj.includeFormatif !== false;
  const wTpFmt = subjectObj.bobotTp?.formatif ?? 50;
  const wTpSum = subjectObj.bobotTp?.sumatif ?? 50;
  const wTpRapor = subjectObj.bobot?.formatif ?? 60;
  const wSts = subjectObj.bobot?.sts ?? 20;
  const wSas = subjectObj.bobot?.sas ?? 20;
  const deskripsiMode = data.school?.deskripsiMode || 'tp';

  const classStudents = legerRows.map((r) => r.student);

  const handleDownloadTemplate = () => {
    exportMapelTemplateXlsx({
      classId,
      subjectConfig: subjectObj,
      students: classStudents,
      gradesMap: currentPeriodStore.grades,
    });
    addToast(`Template Excel ${subjectObj.kode} (${classId}) berhasil diunduh.`, 'success');
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { updates, matchedCount } = await importMapelGradesXlsx(file, {
        students: classStudents,
        subjectConfig: subjectObj,
      });
      if (matchedCount === 0) {
        addToast('Tidak ada baris siswa yang cocok dengan kelas ini.', 'error');
      } else {
        bulkImportMapelGrades(subjectObj.kode, updates);
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
    e.target.value = '';
  };

  const handleExportRekap = () => {
    exportMapelRekapXlsx({
      classId,
      subjectConfig: subjectObj,
      legerRows,
      gradesMap: currentPeriodStore.grades,
      predikatRules: data.predikatRules,
      deskripsiMode,
    });
    addToast(`Rekap lengkap ${subjectObj.kode} (${classId}) diekspor ke Excel.`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* Toolbar Template, Import & Export */}
      <div className="p-4 rounded-2xl bg-pastel-mint border border-[#DCEADF] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h4 className="text-sm font-extrabold text-navy-800 flex items-center gap-2">
            <Calculator className="w-4 h-4 text-primary-600" />
            Rekap Keseluruhan & Bobot Pengalian — {subjectObj.nama} ({classId})
          </h4>
          <p className="text-xs text-slate-600 leading-relaxed">
            Rumus Nilai Akhir:{' '}
            <span className="font-bold text-navy-800">
              (Rata-Rata TP × {wTpRapor}%) + (UTS/STS × {wSts}%) + (UAS/SAS × {wSas}%)
            </span>{' '}
            • Nilai tiap TP:{' '}
            <span className="font-bold text-primary-700">
              {includeFormatif
                ? `(Formatif × ${wTpFmt}%) + (Sumatif × ${wTpSum}%)`
                : '100% Sumatif TP (Formatif tidak dilibatkan)'}
            </span>{' '}
            • Mode Deskripsi Rapor:{' '}
            <Badge variant={deskripsiMode === 'bab' ? 'amber' : 'sky'}>
              {deskripsiMode === 'bab' ? 'Capaian BAB' : 'Capaian TP'}
            </Badge>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button size="xs" variant="outline" icon={Download} onClick={handleDownloadTemplate}>
            Template Excel Mapel
          </Button>
          <Button size="xs" variant="soft" icon={Upload} onClick={() => importRef.current?.click()}>
            Import Nilai Excel
          </Button>
          <input
            ref={importRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleImportExcel}
            className="hidden"
          />
          <Button size="xs" variant="primary" icon={FileSpreadsheet} onClick={handleExportRekap}>
            Export Rekap (.xlsx)
          </Button>
          <LandscapePrintControl
            tableRef={tableRef}
            school={data.school}
            title={`REKAP NILAI ${subjectObj.nama.toUpperCase()} (${subjectObj.kode}) — ${classId.toUpperCase()}`}
            subtitle={`TA ${effectiveAcademic.tahunAkademik} • Semester ${effectiveAcademic.semester} • KKM ${subjectObj.kkm} • Bobot: Rata TP ${wTpRapor}% / STS ${wSts}% / SAS ${wSas}%`}
            waliName={activeUser?.nama}
            tanggal={effectiveAcademic.tanggalRaporSAS}
          />
        </div>
      </div>

      {/* Ringkasan Struktur BAB, Capaian BAB & TP yang Aktif */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {babs.map((bab) => (
          <div
            key={bab.id}
            className="p-3.5 rounded-2xl border border-[#E2ECF5] bg-white space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-navy-800">{bab.nama}</span>
              <Badge variant="sky">{(bab.tps || []).length} TP</Badge>
            </div>
            {bab.capaianBab && bab.capaianBab.trim() !== '' && (
              <p className="text-[11px] bg-pastel-sand border border-[#EAE1CF] text-[#6E5221] px-2.5 py-1.5 rounded-lg leading-relaxed">
                <b>Capaian BAB:</b> {bab.capaianBab}
              </p>
            )}
            <div className="space-y-0.5 text-[11px] text-slate-500">
              {(bab.tps || []).map((t) => (
                <p key={t.id} className="truncate" title={t.deskripsi}>
                  <b className="text-primary-700">{t.kode}:</b> {t.deskripsi || '(belum diisi)'}
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Full Rekap Table showing Bab, TP, Rata-Rata TP, UTS/STS, UAS/SAS & Weighted Multiplier Breakdown */}
      <div className="overflow-x-auto rounded-2xl border border-[#E2ECF5]">
        <table ref={tableRef} className="w-full text-left border-collapse">
          <thead>
            {/* Group Header */}
            <tr className="bg-[#EFF5FB] border-b border-[#D7E4F0] text-[10px] font-extrabold uppercase tracking-wider text-navy-800">
              <th rowSpan={2} className="py-2.5 px-3 text-center w-10">
                No
              </th>
              <th
                rowSpan={2}
                className="py-2.5 px-4 min-w-[180px] sticky left-0 bg-[#EFF5FB] z-10 border-r border-[#D7E4F0]"
              >
                Nama Peserta Didik
              </th>
              {babs.map((bab) => (
                <th
                  key={bab.id}
                  colSpan={(bab.tps || []).length + 1}
                  className="py-2 px-2 text-center border-r border-[#D7E4F0] bg-white"
                >
                  {bab.nama}
                </th>
              ))}
              <th
                colSpan={2}
                className="py-2 px-2 text-center border-r border-[#D7E4F0] bg-pastel-mint text-forest-800"
              >
                Rata-Rata TP ({wTpRapor}%)
              </th>
              <th
                colSpan={2}
                className="py-2 px-2 text-center border-r border-[#D7E4F0] bg-pastel-sky text-cobalt-800"
              >
                UTS / STS ({wSts}%)
              </th>
              <th
                colSpan={2}
                className="py-2 px-2 text-center border-r border-[#D7E4F0] bg-pastel-mint text-forest-800"
              >
                UAS / SAS ({wSas}%)
              </th>
              <th colSpan={3} className="py-2 px-2 text-center bg-navy-800 text-white">
                Hasil Akhir Rapor
              </th>
            </tr>
            {/* Sub Header */}
            <tr className="bg-[#F8FBFE] border-b border-[#E2ECF5] text-[10px] font-bold text-slate-600">
              {babs.map((bab) => (
                <React.Fragment key={`${bab.id}-sub`}>
                  {(bab.tps || []).map((tp) => (
                    <th
                      key={tp.id}
                      title={tp.deskripsi || tp.kode}
                      className="py-2 px-2 text-center whitespace-nowrap"
                    >
                      {tp.kode}
                    </th>
                  ))}
                  <th className="py-2 px-2 text-center whitespace-nowrap border-r border-[#D7E4F0] text-primary-700">
                    NA Bab
                  </th>
                </React.Fragment>
              ))}
              <th className="py-2 px-2 text-center whitespace-nowrap bg-[#F5FAF6]">Rata TP</th>
              <th className="py-2 px-2 text-center whitespace-nowrap bg-pastel-mint border-r border-[#D7E4F0] text-forest-800">
                × {wTpRapor}%
              </th>
              <th className="py-2 px-2 text-center whitespace-nowrap bg-[#F4F9FC]">Nilai</th>
              <th className="py-2 px-2 text-center whitespace-nowrap bg-pastel-sky border-r border-[#D7E4F0] text-cobalt-800">
                × {wSts}%
              </th>
              <th className="py-2 px-2 text-center whitespace-nowrap bg-[#F5FAF6]">Nilai</th>
              <th className="py-2 px-2 text-center whitespace-nowrap bg-pastel-mint border-r border-[#D7E4F0] text-forest-800">
                × {wSas}%
              </th>
              <th className="py-2 px-2 text-center whitespace-nowrap font-extrabold text-navy-800">
                Total
              </th>
              <th className="py-2 px-2 text-center">Pred</th>
              <th className="py-2 px-2 text-center">Ket</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#EDF3F9] text-xs">
            {legerRows.map(({ student, subjectResults }) => {
              const res = subjectResults[subjectObj.kode];

              const kaliTp =
                res?.rataRataTP !== null ? roundNum(res.rataRataTP * (wTpRapor / 100), 2) : null;
              const kaliSts = res?.sts !== null ? roundNum(res.sts * (wSts / 100), 2) : null;
              const kaliSas = res?.sas !== null ? roundNum(res.sas * (wSas / 100), 2) : null;

              return (
                <tr key={student.id} className="hover:bg-[#F8FBFE]">
                  <td className="py-2 px-3 text-center font-semibold text-slate-500">
                    {student.no}
                  </td>
                  <td className="py-2 px-4 font-bold text-navy-800 sticky left-0 bg-white border-r border-[#EDF3F9]">
                    {student.nama}
                  </td>
                  {babs.map((bab) => (
                    <React.Fragment key={`${student.id}-${bab.id}`}>
                      {(bab.tps || []).map((tp) => {
                        const tr = res?.tpResults?.[tp.id];
                        return (
                          <td
                            key={tp.id}
                            className="py-2 px-2 text-center text-slate-700"
                            title={
                              includeFormatif
                                ? `Formatif: ${formatScore(tr?.formatif, 1)} | Sumatif: ${formatScore(tr?.sumatif, 1)}`
                                : `Sumatif: ${formatScore(tr?.sumatif, 1)}`
                            }
                          >
                            <div className="font-semibold">{formatScore(tr?.nilai, 1)}</div>
                            {includeFormatif && (tr?.formatif !== null || tr?.sumatif !== null) && (
                              <div className="text-[9px] text-slate-400 leading-tight whitespace-nowrap">
                                F:{formatScore(tr?.formatif, 0)} S:{formatScore(tr?.sumatif, 0)}
                              </div>
                            )}
                          </td>
                        );
                      })}
                      <td className="py-2 px-2 text-center font-bold text-primary-700 border-r border-[#EDF3F9]">
                        {formatScore(res?.babResults?.[bab.id]?.na, 1)}
                      </td>
                    </React.Fragment>
                  ))}
                  <td className="py-2 px-2 text-center font-semibold text-slate-700 bg-white">
                    {formatScore(res?.rataRataTP, 2)}
                  </td>
                  <td className="py-2 px-2 text-center font-extrabold text-primary-700 bg-[#F5FAF6] border-r border-[#D7E4F0]">
                    {formatScore(kaliTp, 2)}
                  </td>
                  <td className="py-2 px-2 text-center font-semibold text-slate-700 bg-white">
                    {formatScore(res?.sts, 1)}
                  </td>
                  <td className="py-2 px-2 text-center font-extrabold text-cobalt-700 bg-[#F4F9FC] border-r border-[#D7E4F0]">
                    {formatScore(kaliSts, 2)}
                  </td>
                  <td className="py-2 px-2 text-center font-semibold text-slate-700 bg-white">
                    {formatScore(res?.sas, 1)}
                  </td>
                  <td className="py-2 px-2 text-center font-extrabold text-primary-700 bg-[#F5FAF6] border-r border-[#D7E4F0]">
                    {formatScore(kaliSas, 2)}
                  </td>
                  <td className="py-2 px-2.5 text-center font-extrabold text-navy-800 bg-pastel-mint">
                    {formatScore(res?.nilaiRaporSAS, 2)}
                  </td>
                  <td className="py-2 px-2 text-center">
                    <PredikatBadge huruf={res?.predikatSAS?.huruf} />
                  </td>
                  <td className="py-2 px-2 text-center whitespace-nowrap">
                    <span
                      className={`text-[11px] font-bold ${
                        res?.ketSAS === 'Perlu Bimbingan' ? 'text-amber-600' : 'text-primary-700'
                      }`}
                    >
                      {res?.ketSAS || '-'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
